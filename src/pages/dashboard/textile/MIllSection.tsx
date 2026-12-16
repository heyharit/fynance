import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Plus, Factory, Trash2, Search } from 'lucide-react'

type Quality = { id: string; name: string }
type Godown  = { id: string; name: string }
type Vendor  = { id: string; display_name: string }

type MillTxn = {
  id: string
  transaction_number: string
  transaction_date: string
  transaction_type: 'SENT' | 'RECEIPT' | 'RETURN'
  vendor_id: string | null
  quality_id: string | null
  godown_id: string | null
  lot_number: string | null
  takas: number
  metres: number
  weight_kg: number
  process_charges: number
  vehicle_number: string | null
  status: string
  notes: string | null
  vendors: { display_name: string } | null
  textile_qualities: { name: string } | null
  godowns: { name: string } | null
}

const todayStr = () => new Date().toISOString().split('T')[0]

const TYPE_COLORS: Record<string, string> = {
  SENT:    'border-orange-500 text-orange-700 bg-orange-50 dark:bg-orange-900/20',
  RECEIPT: 'border-green-500 text-green-700 bg-green-50 dark:bg-green-900/20',
  RETURN:  'border-red-500 text-red-700 bg-red-50 dark:bg-red-900/20',
}

export function MillSection() {
  const { currentOrg } = useOrganization()
  const [transactions, setTransactions] = useState<MillTxn[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'ALL' | 'SENT' | 'RECEIPT' | 'RETURN'>('ALL')
  const [search, setSearch] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)

  const [qualities, setQualities] = useState<Quality[]>([])
  const [godowns, setGodowns]     = useState<Godown[]>([])
  const [vendors, setVendors]     = useState<Vendor[]>([])

  // Form
  const [txnNumber, setTxnNumber]           = useState('')
  const [txnDate, setTxnDate]               = useState(todayStr())
  const [txnType, setTxnType]               = useState<'SENT' | 'RECEIPT' | 'RETURN'>('SENT')
  const [vendorId, setVendorId]             = useState('')
  const [qualityId, setQualityId]           = useState('')
  const [godownId, setGodownId]             = useState('')
  const [lotNumber, setLotNumber]           = useState('')
  const [takas, setTakas]                   = useState<number | ''>('')
  const [metres, setMetres]                 = useState<number | ''>('')
  const [weightKg, setWeightKg]             = useState<number | ''>('')
  const [processCharges, setProcessCharges] = useState<number | ''>('')
  const [vehicleNumber, setVehicleNumber]   = useState('')
  const [status, setStatus]                 = useState('OPEN')
  const [notes, setNotes]                   = useState('')

  // Quick-add vendor
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [newVendorPhone, setNewVendorPhone] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)

  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase.from('vendors').insert({ organization_id: currentOrg.id, display_name: newVendorName.trim(), phone: newVendorPhone.trim() || null }).select().single()
    if (error) { toast(error.message, 'error') } else { setVendors(prev => [...prev, data as Vendor]); setVendorId((data as any).id); setShowNewVendor(false); setNewVendorName(''); setNewVendorPhone('') }
    setSavingVendor(false)
  }

  const fetchTxns = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('mill_transactions')
      .select('*, vendors(display_name), textile_qualities(name), godowns(name)')
      .eq('organization_id', currentOrg.id)
      .order('transaction_date', { ascending: false })
    if (error) toast('Failed to load mill transactions', 'error')
    else setTransactions((data ?? []) as unknown as MillTxn[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const [qRes, gRes, vRes] = await Promise.all([
      supabase.from('textile_qualities').select('id, name').eq('organization_id', currentOrg.id),
      supabase.from('godowns').select('id, name').eq('organization_id', currentOrg.id),
      supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id),
    ])
    if (qRes.data) setQualities(qRes.data as Quality[])
    if (gRes.data) setGodowns(gRes.data as Godown[])
    if (vRes.data) setVendors(vRes.data as Vendor[])
  }

  useEffect(() => { if (currentOrg) { fetchTxns(); fetchDropdowns() } }, [currentOrg])

  const openForm = () => {
    const t = tab === 'ALL' ? 'SENT' : tab
    const count = transactions.filter(x => x.transaction_type === t).length + 1
    const pfx = t === 'SENT' ? 'MS' : t === 'RECEIPT' ? 'MR' : 'MRT'
    setTxnNumber(`${pfx}-${String(count).padStart(3, '0')}`)
    setTxnDate(todayStr()); setTxnType(t); setVendorId(''); setQualityId('')
    setGodownId(''); setLotNumber(''); setTakas(''); setMetres(''); setWeightKg('')
    setProcessCharges(''); setVehicleNumber(''); setStatus('OPEN'); setNotes('')
    setShowForm(true)
  }

  const handleSave = async () => {
    if (!currentOrg || !txnNumber.trim()) { toast('Transaction number required', 'error'); return }
    setSaving(true)
    const { error } = await supabase.from('mill_transactions').insert({
      organization_id: currentOrg.id,
      transaction_number: txnNumber.trim(),
      transaction_date: txnDate,
      transaction_type: txnType,
      vendor_id: vendorId || null,
      quality_id: qualityId || null,
      godown_id: godownId || null,
      lot_number: lotNumber.trim() || null,
      takas: takas || 0,
      metres: metres || 0,
      weight_kg: weightKg || 0,
      process_charges: processCharges || 0,
      vehicle_number: vehicleNumber.trim() || null,
      status,
      notes: notes.trim() || null,
    })
    if (error) toast(error.message, 'error')
    else { toast('Mill transaction created!', 'success'); setShowForm(false); fetchTxns() }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('mill_transactions').delete().eq('id', deleteId)
    if (error) toast(error.message, 'error')
    else { toast('Deleted', 'success'); fetchTxns() }
    setDeleteId(null); setDeleting(false)
  }

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const filtered = useMemo(() => {
    let res = tab === 'ALL' ? transactions : transactions.filter(t => t.transaction_type === tab)
    if (search.trim()) {
      const q = search.toLowerCase()
      res = res.filter(t => t.transaction_number.toLowerCase().includes(q) || (t.lot_number ?? '').toLowerCase().includes(q) || (t.vendors?.display_name ?? '').toLowerCase().includes(q))
    }
    return res
  }, [transactions, tab, search])

  const totalSent    = transactions.filter(t => t.transaction_type === 'SENT').reduce((s, t) => s + t.takas, 0)
  const totalRecvd   = transactions.filter(t => t.transaction_type === 'RECEIPT').reduce((s, t) => s + t.takas, 0)
  const pendingTakas = totalSent - totalRecvd

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            <Factory className="h-8 w-8" />Mill Section
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Mill Sent · Mill Receipt · Returns · Lot tracking · {transactions.length} records</p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> New Entry
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Entries',    value: String(transactions.length),                                    color: 'border-t-primary' },
          { label: 'Sent to Mill',     value: `${totalSent} takas`,                                          color: 'border-t-orange-500' },
          { label: 'Received Back',    value: `${totalRecvd} takas`,                                         color: 'border-t-green-500' },
          { label: 'Pending at Mill',  value: `${Math.max(0, pendingTakas)} takas`,                         color: pendingTakas > 0 ? 'border-t-yellow-500' : 'border-t-green-500' },
        ].map(c => (
          <div key={c.label} className={`border border-border border-t-4 ${c.color} p-4 bg-background`}>
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-2">{c.label}</p>
            <p className="text-xl font-black tabular-nums">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex border border-border divide-x divide-border">
          {(['ALL', 'SENT', 'RECEIPT', 'RETURN'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2.5 text-xs font-black uppercase tracking-widest transition-colors ${tab === t ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}>
              {t === 'ALL' ? 'All' : t === 'SENT' ? '→ Mill Sent' : t === 'RECEIPT' ? '← Mill Receipt' : '↩ Return'}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search txn, lot, mill..."
            className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
        </div>
      </div>

      {loading ? <TableSkeleton rows={6} cols={9} /> : filtered.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <Factory className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No mill transactions yet</p>
          <Button onClick={openForm} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest"><Plus className="mr-2 h-4 w-4" />Create First Entry</Button>
        </div>
      ) : (
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border bg-muted/30">
              {['Txn #', 'Date', 'Type', 'Mill / Vendor', 'Quality', 'Lot #', 'Takas', 'Metres', 'Process Charges', 'Status', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y divide-border">
              {filtered.map(t => (
                <tr key={t.id} className="hover:bg-muted/40 transition-colors">
                  <td className="px-4 py-3 font-mono font-bold">{t.transaction_number}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{t.transaction_date}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] font-black uppercase tracking-widest border px-2 py-1 ${TYPE_COLORS[t.transaction_type] ?? ''}`}>{t.transaction_type}</span>
                  </td>
                  <td className="px-4 py-3 font-medium">{t.vendors?.display_name ?? '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{t.textile_qualities?.name ?? '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs">{t.lot_number ?? '—'}</td>
                  <td className="px-4 py-3 tabular-nums font-bold">{t.takas}</td>
                  <td className="px-4 py-3 tabular-nums">{t.metres?.toFixed(2)}</td>
                  <td className="px-4 py-3 font-mono">{t.process_charges ? fmt(t.process_charges) : '—'}</td>
                  <td className="px-4 py-3">
                    <span className="text-[10px] font-black uppercase tracking-widest border border-border px-1.5 py-0.5 text-muted-foreground">{t.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => setDeleteId(t.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title={`New Mill ${txnType}`} size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4">
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Txn Number *</label>
              <input value={txnNumber} onChange={e => setTxnNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Date</label>
              <input type="date" value={txnDate} onChange={e => setTxnDate(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Type</label>
              <select value={txnType} onChange={e => setTxnType(e.target.value as any)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="SENT">SENT (to Mill)</option>
                <option value="RECEIPT">RECEIPT (from Mill)</option>
                <option value="RETURN">RETURN</option></select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Mill / Vendor</label>
              <select value={vendorId} onChange={e => setVendorId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select mill...</option>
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
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Godown</label>
              <select value={godownId} onChange={e => setGodownId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">—</option>
                {godowns.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Lot Number</label>
              <input value={lotNumber} onChange={e => setLotNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Takas</label>
              <input type="number" min="0" value={takas} onChange={e => setTakas(parseInt(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Metres</label>
              <input type="number" min="0" step="0.01" value={metres} onChange={e => setMetres(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Weight (kg)</label>
              <input type="number" min="0" step="0.001" value={weightKg} onChange={e => setWeightKg(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Process Charges</label>
              <input type="number" min="0" step="0.01" value={processCharges} onChange={e => setProcessCharges(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Vehicle Number</label>
              <input value={vehicleNumber} onChange={e => setVehicleNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
          </div>
          <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary resize-none" /></div>
          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">{saving ? 'Saving…' : 'Save Entry'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Entry" message="Delete this mill transaction?" confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
