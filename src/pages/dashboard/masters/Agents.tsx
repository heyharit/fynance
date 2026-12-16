import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { getTerms } from '@/lib/terminology'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { toast } from '@/components/ui/Toast'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { UserCheck, Plus, X, Search, Pencil, Trash2, MapPin } from 'lucide-react'

type Agent = {
  id: string; name: string; phone: string | null; email: string | null
  commission_rate: number; tax_number: string | null; pan_number: string | null
  address: string | null; city: string | null; pincode: string | null
  delivery_address: string | null; delivery_city: string | null; delivery_pincode: string | null
}

const EMPTY = { name: '', phone: '', email: '', commission_rate: 0, tax_number: '', pan_number: '', address: '', city: '', pincode: '', delivery_address: '', delivery_city: '', delivery_pincode: '' }
const inp = 'w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary'

export function Agents() {
  const { currentOrg } = useOrganization()
  const T = getTerms(currentOrg?.industry_type)
  const [agents, setAgents] = useState<Agent[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ ...EMPTY })
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editData, setEditData] = useState({ ...EMPTY })
  const [search, setSearch] = useState('')
  const [sameAsOffice, setSameAsOffice] = useState(true)
  const [editSameAsOffice, setEditSameAsOffice] = useState(true)

  useEffect(() => { if (currentOrg) fetchAgents() }, [currentOrg])

  const fetchAgents = async () => {
    setLoading(true)
    const { data } = await supabase.from('agents').select('*').eq('organization_id', currentOrg!.id).order('name')
    if (data) setAgents(data)
    setLoading(false)
  }

  const filtered = useMemo(() => {
    if (!search.trim()) return agents
    const q = search.toLowerCase()
    return agents.filter(a => a.name.toLowerCase().includes(q) || (a.phone || '').includes(q) || (a.email || '').toLowerCase().includes(q))
  }, [agents, search])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg || !form.name.trim()) return
    setSaving(true)
    const payload = { ...form, ...(sameAsOffice ? { delivery_address: form.address, delivery_city: form.city, delivery_pincode: form.pincode } : {}) }
    const { error, data } = await supabase.from('agents').insert({ organization_id: currentOrg.id, ...payload }).select().single()
    if (error) toast('Failed: ' + error.message, 'error')
    else { setAgents(prev => [...prev, data as Agent].sort((a, b) => a.name.localeCompare(b.name))); setForm({ ...EMPTY }); setShowForm(false); setSameAsOffice(true); toast(`${T.agent} added!`, 'success') }
    setSaving(false)
  }

  const startEdit = (a: Agent) => {
    setEditId(a.id)
    setEditData({ name: a.name, phone: a.phone || '', email: a.email || '', commission_rate: a.commission_rate, tax_number: a.tax_number || '', pan_number: a.pan_number || '', address: a.address || '', city: a.city || '', pincode: a.pincode || '', delivery_address: a.delivery_address || '', delivery_city: a.delivery_city || '', delivery_pincode: a.delivery_pincode || '' })
    setEditSameAsOffice(!a.delivery_address || a.delivery_address === a.address)
  }

  const handleUpdate = async (id: string) => {
    if (!editData.name.trim()) { toast('Name required', 'error'); return }
    setSaving(true)
    const payload = { ...editData, commission_rate: Number(editData.commission_rate), ...(editSameAsOffice ? { delivery_address: editData.address, delivery_city: editData.city, delivery_pincode: editData.pincode } : {}) }
    const { error } = await supabase.from('agents').update(payload).eq('id', id)
    if (error) toast('Failed', 'error')
    else { setAgents(p => p.map(a => a.id === id ? { ...a, ...payload } : a).sort((a, b) => a.name.localeCompare(b.name))); setEditId(null); toast('Updated!', 'success') }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return; setDeleting(true)
    const { error } = await supabase.from('agents').delete().eq('id', deleteId)
    if (error) toast('Failed: ' + error.message, 'error')
    else { setAgents(p => p.filter(a => a.id !== deleteId)); toast('Deleted', 'success') }
    setDeleteId(null); setDeleting(false)
  }

  const AddrBlock = ({ obj, setObj, same, setS }: { obj: Record<string, string>, setObj: (v: Record<string, string>) => void, same: boolean, setS: (v: boolean) => void }) => (
    <div className="space-y-3">
      <div><label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Billing Address</label><input value={obj.address || ''} onChange={e => setObj({ ...obj, address: e.target.value })} placeholder="Street / Area" className={inp} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">City</label><input value={obj.city || ''} onChange={e => setObj({ ...obj, city: e.target.value })} className={inp} /></div>
        <div><label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Pincode</label><input value={obj.pincode || ''} onChange={e => setObj({ ...obj, pincode: e.target.value })} className={inp} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm font-bold cursor-pointer select-none">
        <input type="checkbox" checked={same} onChange={e => setS(e.target.checked)} className="w-4 h-4 accent-primary" />
        Delivery address same as billing
      </label>
      {!same && (
        <div className="space-y-3 pl-4 border-l-2 border-primary/30">
          <p className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-1"><MapPin className="h-3 w-3" /> Delivery Address</p>
          <input value={obj.delivery_address || ''} onChange={e => setObj({ ...obj, delivery_address: e.target.value })} placeholder="Street / Area" className={inp} />
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">City</label><input value={obj.delivery_city || ''} onChange={e => setObj({ ...obj, delivery_city: e.target.value })} className={inp} /></div>
            <div><label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Pincode</label><input value={obj.delivery_pincode || ''} onChange={e => setObj({ ...obj, delivery_pincode: e.target.value })} className={inp} /></div>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tighter">{T.agents}</h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">{agents.length} {T.agents.toLowerCase()} on record</p>
        </div>
        <Button onClick={() => { setShowForm(!showForm); setEditId(null) }} className="h-11 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          {showForm ? <><X className="mr-2 h-4 w-4" />Cancel</> : <><Plus className="mr-2 h-4 w-4" />Add {T.agent}</>}
        </Button>
      </div>

      {showForm && (
        <Card className="rounded-none border-2 border-primary">
          <CardHeader className="border-b border-border bg-primary/5 py-3 px-6"><CardTitle className="font-black uppercase tracking-widest text-sm text-primary">New {T.agent}</CardTitle></CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleAdd} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { k: 'name', l: 'Name', r: true }, { k: 'phone', l: 'Phone', t: 'tel' }, { k: 'email', l: 'Email', t: 'email' },
                  { k: 'tax_number', l: 'GSTIN' }, { k: 'pan_number', l: 'PAN Number' },
                ].map(({ k, l, t = 'text', r = false }) => (
                  <div key={k}><label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">{l}{r ? ' *' : ''}</label><input type={t} value={(form as any)[k] || ''} onChange={e => setForm(p => ({ ...p, [k]: e.target.value }))} required={r} className={inp} /></div>
                ))}
                <div>
                  <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Commission Rate (%)</label>
                  <input type="number" min="0" max="100" step="0.01" value={form.commission_rate} onChange={e => setForm(p => ({ ...p, commission_rate: parseFloat(e.target.value) || 0 }))} className={inp} />
                </div>
              </div>
              <AddrBlock obj={form as unknown as Record<string, string>} setObj={v => setForm(v as any)} same={sameAsOffice} setS={setSameAsOffice} />
              <div className="flex gap-3">
                <Button type="submit" disabled={saving || !form.name.trim()} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest px-6">{saving ? 'Saving...' : `Save ${T.agent}`}</Button>
                <Button type="button" onClick={() => { setShowForm(false); setForm({ ...EMPTY }) }} variant="outline" className="rounded-none font-bold uppercase tracking-widest px-6">Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${T.agents.toLowerCase()}...`} className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
      </div>

      {loading ? <TableSkeleton rows={5} cols={6} /> : (
        <Card className="rounded-none">
          <CardHeader className="border-b border-border bg-muted/30 py-3 px-6"><CardTitle className="font-black uppercase tracking-widest text-sm flex items-center gap-2"><UserCheck className="h-4 w-4" /> {T.agent} Registry ({filtered.length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            {filtered.length === 0 ? (
              <div className="p-16 text-center space-y-3"><UserCheck className="h-12 w-12 text-muted-foreground/40 mx-auto" /><p className="font-black text-lg">{search ? 'No match' : `No ${T.agents.toLowerCase()} yet`}</p><p className="text-muted-foreground text-sm">{search ? 'Try a different search.' : `Add your first ${T.agent.toLowerCase()} to get started.`}</p></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border bg-muted/20">{['Name', 'Phone', 'Email', 'GSTIN', 'PAN', 'Commission', 'City', 'Actions'].map(h => <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map(a => (
                      <tr key={a.id} className="hover:bg-muted/30 transition-colors group">
                        <td className="px-4 py-3 font-bold">{a.name}{a.address && <p className="text-xs text-muted-foreground font-normal">{a.address}{a.city ? `, ${a.city}` : ''}</p>}</td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{a.phone || '—'}</td>
                        <td className="px-4 py-3 text-muted-foreground">{a.email || '—'}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{a.tax_number || '—'}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{a.pan_number || '—'}</td>
                        <td className="px-4 py-3 text-muted-foreground">{a.commission_rate}%</td>
                        <td className="px-4 py-3 text-muted-foreground">{a.city || '—'}</td>
                        <td className="px-4 py-3"><div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity"><button onClick={() => startEdit(a)} className="p-1.5 text-muted-foreground hover:text-primary"><Pencil className="h-4 w-4" /></button><button onClick={() => setDeleteId(a.id)} className="p-1.5 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Modal open={!!editId} onClose={() => setEditId(null)} title={`Edit ${T.agent}`} size="lg">
        <div className="space-y-5 p-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[{ k: 'name', l: 'Name *' }, { k: 'phone', l: 'Phone', t: 'tel' }, { k: 'email', l: 'Email', t: 'email' }, { k: 'tax_number', l: 'GSTIN' }, { k: 'pan_number', l: 'PAN Number' }].map(({ k, l, t = 'text' }) => (
              <div key={k}><label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">{l}</label><input type={t} value={(editData as any)[k] || ''} onChange={e => setEditData(p => ({ ...p, [k]: e.target.value }))} className={inp} autoFocus={k === 'name'} /></div>
            ))}
            <div><label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Commission Rate (%)</label><input type="number" min="0" max="100" step="0.01" value={editData.commission_rate} onChange={e => setEditData(p => ({ ...p, commission_rate: parseFloat(e.target.value) || 0 }))} className={inp} /></div>
          </div>
          <AddrBlock obj={editData as unknown as Record<string, string>} setObj={v => setEditData(v as any)} same={editSameAsOffice} setS={setEditSameAsOffice} />
          <div className="flex gap-3 pt-2 border-t border-border">
            <Button onClick={() => editId && handleUpdate(editId)} disabled={saving || !editData.name.trim()} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest px-6">{saving ? 'Saving...' : 'Save Changes'}</Button>
            <Button onClick={() => setEditId(null)} variant="outline" className="rounded-none font-bold uppercase tracking-widest px-6">Cancel</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title={`Delete ${T.agent}`} message={`Permanently delete this ${T.agent.toLowerCase()}?`} confirmLabel={deleting ? 'Deleting...' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
