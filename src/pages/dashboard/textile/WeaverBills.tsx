import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Plus, Briefcase, Trash2, Search } from 'lucide-react'

type Quality = { id: string; name: string }
type Vendor  = { id: string; display_name: string }

type WeaverBill = {
  id: string
  bill_number: string
  bill_date: string
  vendor_id: string | null
  quality_id: string | null
  takas: number
  metres: number
  weight_kg: number
  rate: number
  amount: number
  tax_amount: number
  total_amount: number
  status: string
  due_date: string | null
  notes: string | null
  vendors: { display_name: string } | null
  textile_qualities: { name: string } | null
}

const todayStr = () => new Date().toISOString().split('T')[0]

const STATUS_COLORS: Record<string, string> = {
  OPEN:      'border-blue-500 text-blue-700 bg-blue-50 dark:bg-blue-900/20',
  PAID:      'border-green-500 text-green-700 bg-green-50 dark:bg-green-900/20',
  PARTIAL:   'border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-900/20',
  CANCELLED: 'border-red-500 text-red-700 bg-red-50 dark:bg-red-900/20',
}

export function WeaverBills() {
  const { currentOrg } = useOrganization()
  const [bills, setBills] = useState<WeaverBill[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)

  const [qualities, setQualities] = useState<Quality[]>([])
  const [vendors, setVendors]     = useState<Vendor[]>([])

  // Form
  const [billNumber, setBillNumber]     = useState('')
  const [billDate, setBillDate]         = useState(todayStr())
  const [vendorId, setVendorId]         = useState('')
  const [qualityId, setQualityId]       = useState('')
  const [takas, setTakas]               = useState<number | ''>('')
  const [metres, setMetres]             = useState<number | ''>('')
  const [weightKg, setWeightKg]         = useState<number | ''>('')
  const [rate, setRate]                 = useState<number | ''>('')
  const [taxAmount, setTaxAmount]       = useState<number | ''>('')
  const [status, setStatus]             = useState('OPEN')
  const [dueDate, setDueDate]           = useState('')
  const [notes, setNotes]               = useState('')

  // Quick-add vendor
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [newVendorPhone, setNewVendorPhone] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)

  const amount      = (metres || 0) * (rate || 0)
  const totalAmount = amount + (taxAmount || 0)

  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase.from('vendors').insert({ organization_id: currentOrg.id, display_name: newVendorName.trim(), phone: newVendorPhone.trim() || null }).select().single()
    if (error) { toast(error.message, 'error') } else { setVendors(prev => [...prev, data as Vendor]); setVendorId((data as any).id); setShowNewVendor(false); setNewVendorName(''); setNewVendorPhone('') }
    setSavingVendor(false)
  }

  const fetchBills = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('weaver_bills')
      .select('*, vendors(display_name), textile_qualities(name)')
      .eq('organization_id', currentOrg.id)
      .order('bill_date', { ascending: false })
    if (error) toast('Failed to load weaver bills', 'error')
    else setBills((data ?? []) as unknown as WeaverBill[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const [qRes, vRes] = await Promise.all([
      supabase.from('textile_qualities').select('id, name').eq('organization_id', currentOrg.id),
      supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id),
    ])
    if (qRes.data) setQualities(qRes.data as Quality[])
    if (vRes.data) setVendors(vRes.data as Vendor[])
  }

  useEffect(() => { if (currentOrg) { fetchBills(); fetchDropdowns() } }, [currentOrg])

  const openForm = () => {
    const count = bills.length + 1
    setBillNumber(`WB-${String(count).padStart(3, '0')}`)
    setBillDate(todayStr()); setVendorId(''); setQualityId('')
    setTakas(''); setMetres(''); setWeightKg(''); setRate('')
    setTaxAmount(''); setStatus('OPEN'); setDueDate(''); setNotes('')
    setShowForm(true)
  }

  const handleSave = async () => {
    if (!currentOrg || !billNumber.trim()) { toast('Bill number required', 'error'); return }
    if (!vendorId) { toast('Select a weaver/vendor', 'error'); return }
    setSaving(true)
    const { error } = await supabase.from('weaver_bills').insert({
      organization_id: currentOrg.id,
      bill_number: billNumber.trim(),
      bill_date: billDate,
      vendor_id: vendorId,
      quality_id: qualityId || null,
      takas: takas || 0,
      metres: metres || 0,
      weight_kg: weightKg || 0,
      rate: rate || 0,
      amount,
      tax_amount: taxAmount || 0,
      total_amount: totalAmount,
      status,
      due_date: dueDate || null,
      notes: notes.trim() || null,
    })
    if (error) toast(error.message, 'error')
    else { toast('Weaver bill created!', 'success'); setShowForm(false); fetchBills() }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('weaver_bills').delete().eq('id', deleteId)
    if (error) toast(error.message, 'error')
    else { toast('Deleted', 'success'); fetchBills() }
    setDeleteId(null); setDeleting(false)
  }

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const filtered = useMemo(() => {
    if (!search.trim()) return bills
    const q = search.toLowerCase()
    return bills.filter(b => b.bill_number.toLowerCase().includes(q) || (b.vendors?.display_name ?? '').toLowerCase().includes(q))
  }, [bills, search])


  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            <Briefcase className="h-8 w-8" />Weaver Bills
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Bills from weavers for grey cloth supplied · {bills.length} bills</p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> New Bill
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Bills',  value: String(bills.length),                                         color: 'border-t-primary' },
          { label: 'Open',         value: String(bills.filter(b => b.status === 'OPEN').length),        color: 'border-t-blue-500' },
          { label: 'Paid',         value: String(bills.filter(b => b.status === 'PAID').length),        color: 'border-t-green-500' },
          { label: 'Total Amount', value: fmt(bills.reduce((s, b) => s + b.total_amount, 0)),           color: 'border-t-yellow-500' },
        ].map(c => (
          <div key={c.label} className={`border border-border border-t-4 ${c.color} p-4 bg-background`}>
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-2">{c.label}</p>
            <p className="text-xl font-black tabular-nums">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search bill or weaver..."
          className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
      </div>

      {loading ? <TableSkeleton rows={6} cols={9} /> : filtered.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <Briefcase className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No weaver bills yet</p>
          <Button onClick={openForm} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest">
            <Plus className="mr-2 h-4 w-4" />Create First Bill
          </Button>
        </div>
      ) : (
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border bg-muted/30">
              {['Bill #', 'Date', 'Weaver', 'Quality', 'Takas', 'Metres', 'Weight', 'Amount', 'Status', 'Due Date', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y divide-border">
              {filtered.map(b => {
                const isOverdue = b.due_date && new Date(b.due_date) < new Date() && b.status === 'OPEN'
                return (
                  <tr key={b.id} className={`hover:bg-muted/40 transition-colors ${isOverdue ? 'border-l-4 border-red-500' : ''}`}>
                    <td className="px-4 py-3 font-mono font-bold">{b.bill_number}</td>
                    <td className="px-4 py-3 text-muted-foreground tabular-nums">{b.bill_date}</td>
                    <td className="px-4 py-3 font-medium">{b.vendors?.display_name ?? '—'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{b.textile_qualities?.name ?? '—'}</td>
                    <td className="px-4 py-3 tabular-nums font-bold">{b.takas}</td>
                    <td className="px-4 py-3 tabular-nums">{b.metres?.toFixed(2)}</td>
                    <td className="px-4 py-3 tabular-nums">{b.weight_kg ? `${b.weight_kg} kg` : '—'}</td>
                    <td className="px-4 py-3 font-mono font-bold">{fmt(b.total_amount)}</td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] font-black uppercase tracking-widest border px-1.5 py-0.5 ${STATUS_COLORS[b.status] ?? ''}`}>{b.status}</span>
                    </td>
                    <td className={`px-4 py-3 tabular-nums ${isOverdue ? 'text-red-600 font-bold' : 'text-muted-foreground'}`}>{b.due_date ?? '—'}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => setDeleteId(b.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot><tr className="border-t-2 border-border bg-muted/20 font-black">
              <td colSpan={7} className="px-4 py-2 text-xs uppercase tracking-widest">Totals (filtered)</td>
              <td className="px-4 py-2 font-mono">{fmt(filtered.reduce((s, b) => s + b.total_amount, 0))}</td>
              <td colSpan={3} />
            </tr></tfoot>
          </table>
        </div>
      )}

      {/* Form Modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="New Weaver Bill" size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Bill Number *</label>
              <input value={billNumber} onChange={e => setBillNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Bill Date</label>
              <input type="date" value={billDate} onChange={e => setBillDate(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Weaver / Vendor *</label>
              <select value={vendorId} onChange={e => setVendorId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select weaver...</option>
                {vendors.map(v => <option key={v.id} value={v.id}>{v.display_name}</option>)}</select>
              
              {!showNewVendor ? (
                <button type="button" onClick={() => setShowNewVendor(true)}
                  className="mt-1 text-xs text-primary font-bold hover:underline flex items-center gap-1">
                  <Plus className="h-3 w-3" /> Add new vendor
                </button>
              ) : (
                <div className="mt-2 flex gap-2 items-center">
                  <input
                    autoFocus
                    value={newVendorName}
                    onChange={e => setNewVendorName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddVendor() } }}
                    placeholder="Name *"
                    className="flex-1 border border-primary bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <input
                    value={newVendorPhone}
                    onChange={e => setNewVendorPhone(e.target.value)}
                    placeholder="Phone"
                    className="w-24 border border-border bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <button type="button" onClick={handleAddVendor} disabled={savingVendor || !newVendorName.trim()}
                    className="px-3 py-1 text-xs bg-primary text-white font-bold rounded-none disabled:opacity-50">
                    {savingVendor ? '...' : 'Save'}
                  </button>
                  <button type="button" onClick={() => { setShowNewVendor(false); setNewVendorName('') }}
                    className="px-2 py-1 text-xs border border-border font-bold rounded-none">
                    ✕
                  </button>
                </div>
              )}
            </div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Quality</label>
              <select value={qualityId} onChange={e => setQualityId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">—</option>
                {qualities.map(q => <option key={q.id} value={q.id}>{q.name}</option>)}</select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Takas</label>
              <input type="number" min="0" value={takas} onChange={e => setTakas(parseInt(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Metres</label>
              <input type="number" min="0" step="0.01" value={metres} onChange={e => setMetres(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Weight (kg)</label>
              <input type="number" min="0" step="0.001" value={weightKg} onChange={e => setWeightKg(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Rate per Metre</label>
              <input type="number" min="0" step="0.01" value={rate} onChange={e => setRate(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Tax Amount</label>
              <input type="number" min="0" step="0.01" value={taxAmount} onChange={e => setTaxAmount(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Status</label>
              <select value={status} onChange={e => setStatus(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                {['OPEN', 'PAID', 'PARTIAL', 'CANCELLED'].map(s => <option key={s} value={s}>{s}</option>)}</select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Due Date</label>
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
          </div>

          {/* Calculated totals preview */}
          {(amount > 0) && (
            <div className="border border-border bg-muted/10 p-3 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground font-black text-xs uppercase tracking-widest">Amount ({metres || 0} m × {currency}{rate || 0})</span><span className="font-mono tabular-nums">{fmt(amount)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground font-black text-xs uppercase tracking-widest">Tax</span><span className="font-mono tabular-nums">{fmt(taxAmount || 0)}</span></div>
              <div className="flex justify-between font-black border-t border-border pt-1"><span className="uppercase tracking-widest text-xs">Total</span><span className="font-mono tabular-nums text-base">{fmt(totalAmount)}</span></div>
            </div>
          )}

          <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary resize-none" /></div>

          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">{saving ? 'Saving…' : 'Save Bill'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Weaver Bill" message="Delete this weaver bill permanently?" confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
