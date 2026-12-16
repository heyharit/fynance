import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { toast } from '@/components/ui/Toast'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Truck, Plus, X, Search, Pencil, Trash2 } from 'lucide-react'

type Transport = {
  id: string; name: string; phone: string | null; email: string | null
  tax_number: string | null; pan_number: string | null
  address: string | null; city: string | null; pincode: string | null
}

const EMPTY = { name: '', phone: '', email: '', tax_number: '', pan_number: '', address: '', city: '', pincode: '' }
const inp = 'w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary'

export function Transports() {
  const { currentOrg } = useOrganization()
  const [transports, setTransports] = useState<Transport[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ ...EMPTY })
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editData, setEditData] = useState({ ...EMPTY })
  const [search, setSearch] = useState('')

  useEffect(() => { if (currentOrg) fetch() }, [currentOrg])

  const fetch = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data } = await supabase.from('transports').select('*').eq('organization_id', currentOrg.id).order('name')
    if (data) setTransports(data)
    setLoading(false)
  }

  const filtered = useMemo(() => {
    if (!search.trim()) return transports
    const q = search.toLowerCase()
    return transports.filter(t => t.name.toLowerCase().includes(q) || (t.phone || '').includes(q) || (t.tax_number || '').toLowerCase().includes(q) || (t.city || '').toLowerCase().includes(q))
  }, [transports, search])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg || !form.name.trim()) return
    setSaving(true)
    const { error, data } = await supabase.from('transports').insert({ organization_id: currentOrg.id, ...form }).select().single()
    if (error) toast('Failed: ' + error.message, 'error')
    else { setTransports(p => [...p, data as Transport].sort((a, b) => a.name.localeCompare(b.name))); setForm({ ...EMPTY }); setShowForm(false); toast('Transport added!', 'success') }
    setSaving(false)
  }

  const startEdit = (t: Transport) => {
    setEditId(t.id)
    setEditData({ name: t.name, phone: t.phone || '', email: t.email || '', tax_number: t.tax_number || '', pan_number: t.pan_number || '', address: t.address || '', city: t.city || '', pincode: t.pincode || '' })
  }

  const handleUpdate = async (id: string) => {
    if (!editData.name.trim()) { toast('Name required', 'error'); return }
    setSaving(true)
    const { error } = await supabase.from('transports').update(editData).eq('id', id)
    if (error) toast('Failed', 'error')
    else { setTransports(p => p.map(t => t.id === id ? { ...t, ...editData } : t).sort((a, b) => a.name.localeCompare(b.name))); setEditId(null); toast('Updated!', 'success') }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return; setDeleting(true)
    const { error } = await supabase.from('transports').delete().eq('id', deleteId)
    if (error) toast('Failed: ' + error.message, 'error')
    else { setTransports(p => p.filter(t => t.id !== deleteId)); toast('Deleted', 'success') }
    setDeleteId(null); setDeleting(false)
  }

  const FormFields = ({ obj, setObj }: { obj: Record<string, string>, setObj: (v: Record<string, string>) => void }) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {[
        { k: 'name', l: 'Transport Name', r: true }, { k: 'phone', l: 'Phone', t: 'tel' },
        { k: 'email', l: 'Email', t: 'email' }, { k: 'tax_number', l: 'GSTIN' },
        { k: 'pan_number', l: 'PAN Number' }, { k: 'address', l: 'Address' },
        { k: 'city', l: 'City' }, { k: 'pincode', l: 'Pincode' },
      ].map(({ k, l, t = 'text', r = false }) => (
        <div key={k} className={k === 'address' ? 'sm:col-span-2 lg:col-span-1' : ''}>
          <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">{l}{r ? ' *' : ''}</label>
          <input type={t} value={obj[k] || ''} onChange={e => setObj({ ...obj, [k]: e.target.value })} required={r} className={inp} autoFocus={k === 'name'} />
        </div>
      ))}
    </div>
  )

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tighter">Transports</h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Manage transporters for delivery</p>
        </div>
        <Button onClick={() => { setShowForm(!showForm); setEditId(null) }} className="h-11 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          {showForm ? <><X className="mr-2 h-4 w-4" />Cancel</> : <><Plus className="mr-2 h-4 w-4" />Add Transport</>}
        </Button>
      </div>

      {showForm && (
        <Card className="rounded-none border-2 border-primary">
          <CardHeader className="border-b border-border bg-primary/5 py-3 px-6"><CardTitle className="font-black uppercase tracking-widest text-sm text-primary">New Transport</CardTitle></CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleAdd} className="space-y-5">
              <FormFields obj={form} setObj={v => setForm(v as typeof form)} />
              <div className="flex gap-3">
                <Button type="submit" disabled={saving || !form.name.trim()} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest px-6">{saving ? 'Saving...' : 'Save Transport'}</Button>
                <Button type="button" onClick={() => { setShowForm(false); setForm({ ...EMPTY }) }} variant="outline" className="rounded-none font-bold uppercase tracking-widest px-6">Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search transports..." className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
      </div>

      {loading ? <TableSkeleton rows={4} cols={5} /> : (
        <Card className="rounded-none">
          <CardHeader className="border-b border-border bg-muted/30 py-3 px-6"><CardTitle className="font-black uppercase tracking-widest text-sm flex items-center gap-2"><Truck className="h-4 w-4" /> Transporters ({filtered.length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            {filtered.length === 0 ? (
              <div className="p-16 text-center space-y-3"><Truck className="h-12 w-12 text-muted-foreground/40 mx-auto" /><p className="font-black text-lg">{search ? 'No match' : 'No transports yet'}</p><p className="text-muted-foreground text-sm">{search ? 'Try a different search.' : 'Add your first transporter to get started.'}</p></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border bg-muted/20">{['Name', 'Phone', 'GSTIN', 'PAN', 'City', 'Actions'].map(h => <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map(t => (
                      <tr key={t.id} className="hover:bg-muted/30 transition-colors group">
                        <td className="px-4 py-3 font-bold">{t.name}{t.address && <p className="text-xs text-muted-foreground font-normal">{t.address}{t.city ? `, ${t.city}` : ''}</p>}</td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{t.phone || '—'}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{t.tax_number || '—'}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{t.pan_number || '—'}</td>
                        <td className="px-4 py-3 text-muted-foreground">{t.city || '—'}</td>
                        <td className="px-4 py-3"><div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity"><button onClick={() => startEdit(t)} className="p-1.5 text-muted-foreground hover:text-primary"><Pencil className="h-4 w-4" /></button><button onClick={() => setDeleteId(t.id)} className="p-1.5 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Modal open={!!editId} onClose={() => setEditId(null)} title="Edit Transport" size="lg">
        <div className="space-y-5 p-1">
          <FormFields obj={editData as Record<string, string>} setObj={v => setEditData(v as typeof editData)} />
          <div className="flex gap-3 pt-2 border-t border-border">
            <Button onClick={() => editId && handleUpdate(editId)} disabled={saving || !editData.name.trim()} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest px-6">{saving ? 'Saving...' : 'Save Changes'}</Button>
            <Button onClick={() => setEditId(null)} variant="outline" className="rounded-none font-bold uppercase tracking-widest px-6">Cancel</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Transport" message="Permanently delete this transporter?" confirmLabel={deleting ? 'Deleting...' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
