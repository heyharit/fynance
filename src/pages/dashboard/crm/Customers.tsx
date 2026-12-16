import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { getTerms } from '@/lib/terminology'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { toast } from '@/components/ui/Toast'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Users, Plus, X, Search, Pencil, Trash2, MapPin } from 'lucide-react'

type Customer = {
  id: string
  display_name: string
  email: string
  phone: string
  tax_number: string
  pan_number: string
  address: string
  city: string
  pincode: string
  delivery_address: string
  delivery_city: string
  delivery_pincode: string
}

const EMPTY: Omit<Customer, 'id'> = {
  display_name: '', email: '', phone: '', tax_number: '', pan_number: '',
  address: '', city: '', pincode: '',
  delivery_address: '', delivery_city: '', delivery_pincode: '',
}

const inp = 'w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary'

export function Customers() {
  const { currentOrg } = useOrganization()
  const T = getTerms(currentOrg?.industry_type)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ ...EMPTY })
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editData, setEditData] = useState({ ...EMPTY })
  const [sameAsOffice, setSameAsOffice] = useState(true)
  const [editSameAsOffice, setEditSameAsOffice] = useState(true)

  useEffect(() => { if (currentOrg) fetchCustomers() }, [currentOrg])

  const fetchCustomers = async () => {
    setLoading(true)
    const { data } = await supabase.from('customers').select('*').eq('organization_id', currentOrg!.id).order('display_name')
    if (data) setCustomers(data)
    setLoading(false)
  }

  const filtered = useMemo(() => {
    if (!search.trim()) return customers
    const q = search.toLowerCase()
    return customers.filter(c =>
      c.display_name.toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.phone || '').includes(q) ||
      (c.tax_number || '').toLowerCase().includes(q) ||
      (c.city || '').toLowerCase().includes(q)
    )
  }, [customers, search])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg || !form.display_name.trim()) return
    setSaving(true)
    const payload = { ...form }
    if (sameAsOffice) { payload.delivery_address = form.address; payload.delivery_city = form.city; payload.delivery_pincode = form.pincode }
    const { error, data } = await supabase.from('customers').insert({ organization_id: currentOrg.id, ...payload }).select().single()
    if (error) { toast('Failed to add: ' + error.message, 'error') }
    else { setCustomers(prev => [...prev, data].sort((a, b) => a.display_name.localeCompare(b.display_name))); setForm({ ...EMPTY }); setIsCreating(false); setSameAsOffice(true); toast(`${T.customer} added!`, 'success') }
    setSaving(false)
  }

  const startEdit = (c: Customer) => {
    setEditId(c.id)
    setEditData({
      display_name: c.display_name, email: c.email || '', phone: c.phone || '',
      tax_number: c.tax_number || '', pan_number: c.pan_number || '',
      address: c.address || '', city: c.city || '', pincode: c.pincode || '',
      delivery_address: c.delivery_address || '', delivery_city: c.delivery_city || '', delivery_pincode: c.delivery_pincode || '',
    })
    setEditSameAsOffice(!c.delivery_address || c.delivery_address === c.address)
  }

  const handleUpdate = async (id: string) => {
    if (!editData.display_name.trim()) { toast('Name is required', 'error'); return }
    setSaving(true)
    const payload = { ...editData }
    if (editSameAsOffice) { payload.delivery_address = editData.address; payload.delivery_city = editData.city; payload.delivery_pincode = editData.pincode }
    const { error } = await supabase.from('customers').update(payload).eq('id', id)
    if (error) { toast('Failed to update', 'error') }
    else { setCustomers(prev => prev.map(c => c.id === id ? { ...c, ...payload } : c).sort((a, b) => a.display_name.localeCompare(b.display_name))); setEditId(null); toast('Updated!', 'success') }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('customers').delete().eq('id', deleteId)
    if (error) { toast('Failed to delete: ' + error.message, 'error') }
    else { setCustomers(prev => prev.filter(c => c.id !== deleteId)); toast('Deleted', 'success') }
    setDeleteId(null); setDeleting(false)
  }

  const F = ({ label, fkey, obj, setObj, type = 'text', required = false }: { label: string, fkey: string, obj: Record<string, string>, setObj: (v: Record<string, string>) => void, type?: string, required?: boolean }) => (
    <div>
      <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">{label}{required && ' *'}</label>
      <input type={type} value={obj[fkey] || ''} onChange={e => setObj({ ...obj, [fkey]: e.target.value })} required={required} className={inp} />
    </div>
  )

  const AddressBlock = ({ obj, setObj, sameFlag, setSameFlag }: { obj: Record<string, string>, setObj: (v: Record<string, string>) => void, sameFlag: boolean, setSameFlag: (v: boolean) => void }) => (
    <div className="space-y-3">
      <div>
        <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Office / Billing Address</label>
        <input value={obj.address || ''} onChange={e => setObj({ ...obj, address: e.target.value })} placeholder="Street / Area" className={inp} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">City</label>
          <input value={obj.city || ''} onChange={e => setObj({ ...obj, city: e.target.value })} className={inp} />
        </div>
        <div>
          <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Pincode</label>
          <input value={obj.pincode || ''} onChange={e => setObj({ ...obj, pincode: e.target.value })} className={inp} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm font-bold cursor-pointer select-none mt-1">
        <input type="checkbox" checked={sameFlag} onChange={e => setSameFlag(e.target.checked)} className="w-4 h-4 accent-primary" />
        Delivery address same as billing
      </label>
      {!sameFlag && (
        <div className="space-y-3 pl-4 border-l-2 border-primary/30">
          <p className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-1"><MapPin className="h-3 w-3" /> Delivery Address</p>
          <input value={obj.delivery_address || ''} onChange={e => setObj({ ...obj, delivery_address: e.target.value })} placeholder="Street / Area" className={inp} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">City</label>
              <input value={obj.delivery_city || ''} onChange={e => setObj({ ...obj, delivery_city: e.target.value })} className={inp} />
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Pincode</label>
              <input value={obj.delivery_pincode || ''} onChange={e => setObj({ ...obj, delivery_pincode: e.target.value })} className={inp} />
            </div>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tighter">{T.customers}</h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">{customers.length} {T.customers.toLowerCase()} on record</p>
        </div>
        <Button onClick={() => { setIsCreating(!isCreating); setEditId(null) }}
          className="h-11 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          {isCreating ? <><X className="mr-2 h-4 w-4" />Cancel</> : <><Plus className="mr-2 h-4 w-4" />Add {T.customer}</>}
        </Button>
      </div>

      {/* Add Form */}
      {isCreating && (
        <Card className="rounded-none border-2 border-primary">
          <CardHeader className="border-b border-border bg-primary/5 py-3 px-6">
            <CardTitle className="font-black uppercase tracking-widest text-sm text-primary">New {T.customer}</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleCreate} className="space-y-5">
              {/* Basic Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <F label="Name" fkey="display_name" obj={form as Record<string,string>} setObj={v => setForm(v as typeof form)} required />
                <F label="Phone" fkey="phone" obj={form as Record<string,string>} setObj={v => setForm(v as typeof form)} type="tel" />
                <F label="Email" fkey="email" obj={form as Record<string,string>} setObj={v => setForm(v as typeof form)} type="email" />
                <F label="GSTIN" fkey="tax_number" obj={form as Record<string,string>} setObj={v => setForm(v as typeof form)} />
                <F label="PAN Number" fkey="pan_number" obj={form as Record<string,string>} setObj={v => setForm(v as typeof form)} />
              </div>
              {/* Address */}
              <AddressBlock obj={form as Record<string,string>} setObj={v => setForm(v as typeof form)} sameFlag={sameAsOffice} setSameFlag={setSameAsOffice} />
              <div className="flex gap-3">
                <Button type="submit" disabled={saving || !form.display_name.trim()}
                  className="rounded-none bg-primary text-white font-bold uppercase tracking-widest px-6">
                  {saving ? 'Saving...' : `Save ${T.customer}`}
                </Button>
                <Button type="button" onClick={() => { setIsCreating(false); setForm({ ...EMPTY }) }}
                  variant="outline" className="rounded-none font-bold uppercase tracking-widest px-6">Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${T.customers.toLowerCase()}...`}
          className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
      </div>

      {/* Table */}
      {loading ? <TableSkeleton rows={5} cols={6} /> : (
        <Card className="rounded-none">
          <CardHeader className="border-b border-border bg-muted/30 py-3 px-6">
            <CardTitle className="font-black uppercase tracking-widest text-sm flex items-center gap-2">
              <Users className="h-4 w-4" /> {T.customer} Directory ({filtered.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {filtered.length === 0 ? (
              <div className="p-16 text-center space-y-3">
                <Users className="h-12 w-12 text-muted-foreground/40 mx-auto" />
                <p className="font-black text-lg">{search ? `No match` : `No ${T.customers.toLowerCase()} yet`}</p>
                <p className="text-muted-foreground text-sm">{search ? 'Try a different search.' : `Add your first ${T.customer.toLowerCase()} to get started.`}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/20">
                      {['Name', 'Phone', 'Email', 'GSTIN', 'PAN', 'City', 'Actions'].map(h => (
                        <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map(c => (
                      <tr key={c.id} className="hover:bg-muted/30 transition-colors group">
                        <td className="px-4 py-3 font-bold">
                          {c.display_name}
                          {c.address && <p className="text-xs text-muted-foreground font-normal truncate max-w-[160px]">{c.address}{c.city ? `, ${c.city}` : ''}</p>}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{c.phone || '—'}</td>
                        <td className="px-4 py-3 text-muted-foreground">{c.email || '—'}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{c.tax_number || '—'}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{c.pan_number || '—'}</td>
                        <td className="px-4 py-3 text-muted-foreground">{c.city || '—'}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => startEdit(c)} className="p-1.5 text-muted-foreground hover:text-primary transition-colors" title="Edit"><Pencil className="h-4 w-4" /></button>
                            <button onClick={() => setDeleteId(c.id)} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors" title="Delete"><Trash2 className="h-4 w-4" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Edit Modal */}
      <Modal open={!!editId} onClose={() => setEditId(null)} title={`Edit ${T.customer}`} size="lg">
        <div className="space-y-5 p-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Name *', fkey: 'display_name' }, { label: 'Phone', fkey: 'phone', type: 'tel' },
              { label: 'Email', fkey: 'email', type: 'email' }, { label: 'GSTIN', fkey: 'tax_number' }, { label: 'PAN Number', fkey: 'pan_number' },
            ].map(({ label, fkey, type = 'text' }) => (
              <div key={fkey}>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">{label}</label>
                <input type={type} value={(editData as Record<string,string>)[fkey] || ''} onChange={e => setEditData(p => ({ ...p, [fkey]: e.target.value }))}
                  className={inp} autoFocus={fkey === 'display_name'} />
              </div>
            ))}
          </div>
          <AddressBlock obj={editData as Record<string,string>} setObj={v => setEditData(v as typeof editData)} sameFlag={editSameAsOffice} setSameFlag={setEditSameAsOffice} />
          <div className="flex gap-3 pt-2 border-t border-border">
            <Button onClick={() => editId && handleUpdate(editId)} disabled={saving || !editData.display_name.trim()}
              className="rounded-none bg-primary text-white font-bold uppercase tracking-widest px-6">
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
            <Button onClick={() => setEditId(null)} variant="outline" className="rounded-none font-bold uppercase tracking-widest px-6">Cancel</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Customer" message="This will permanently delete the customer. Cannot be undone." confirmLabel={deleting ? 'Deleting...' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
