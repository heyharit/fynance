import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Plus, Hammer, Trash2, Search } from 'lucide-react'

type Quality  = { id: string; name: string }
type Customer = { id: string; display_name: string }
type Vendor   = { id: string; display_name: string }

type JobLine = {
  description: string
  design_number: string
  colour: string
  takas: number
  metres: number
  weight_kg: number
  rate: number
  amount: number
}

type JobWorkTxn = {
  id: string
  transaction_number: string
  transaction_date: string
  transaction_type: string
  job_type: string
  party_type: string | null
  party_id: string | null
  quality_id: string | null
  process_charges: number
  status: string
  textile_qualities: { name: string } | null
}

const JOB_TYPES = ['MILL', 'CUTTING', 'EMBROIDERY', 'DYEING', 'PRINTING', 'WASHING', 'OTHER']
const todayStr = () => new Date().toISOString().split('T')[0]
const emptyLine = (): JobLine => ({ description: '', design_number: '', colour: '', takas: 1, metres: 0, weight_kg: 0, rate: 0, amount: 0 })

const TYPE_COLORS: Record<string, string> = {
  ISSUE:  'text-orange-700 border-orange-500 bg-orange-50 dark:bg-orange-900/20',
  RECEIVE:'text-green-700 border-green-500 bg-green-50 dark:bg-green-900/20',
  BILL:   'text-blue-700 border-blue-500 bg-blue-50 dark:bg-blue-900/20',
  RETURN: 'text-red-700 border-red-500 bg-red-50 dark:bg-red-900/20',
}

export function JobWork() {
  const { currentOrg } = useOrganization()
  const [transactions, setTransactions] = useState<JobWorkTxn[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'ALL' | 'ISSUE' | 'RECEIVE' | 'BILL' | 'RETURN'>('ALL')
  const [search, setSearch] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)

  const [qualities, setQualities] = useState<Quality[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])

  const [txnNumber, setTxnNumber]         = useState('')
  const [txnDate, setTxnDate]             = useState(todayStr())
  const [txnType, setTxnType]             = useState<'ISSUE' | 'RECEIVE' | 'BILL' | 'RETURN'>('ISSUE')
  const [jobType, setJobType]             = useState('MILL')
  const [partyType, setPartyType]         = useState<'CUSTOMER' | 'VENDOR'>('VENDOR')
  const [partyId, setPartyId]             = useState('')
  const [qualityId, setQualityId]         = useState('')
  const [godownId, setGodownId]           = useState('')
  const [processCharges, setProcessCharges] = useState<number | ''>('')
  const [refNumber, setRefNumber]         = useState('')
  const [status, setStatus]               = useState('OPEN')
  const [notes, setNotes]                 = useState('')
  const [lines, setLines]                 = useState<JobLine[]>([emptyLine()])

  // Quick-add vendor/customer
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [newVendorPhone, setNewVendorPhone] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)

  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase.from('vendors').insert({ organization_id: currentOrg.id, display_name: newVendorName.trim(), phone: newVendorPhone.trim() || null }).select().single()
    if (error) { toast(error.message, 'error') } else { setVendors(prev => [...prev, data as Vendor]); setPartyId((data as any).id); setShowNewVendor(false); setNewVendorName(''); setNewVendorPhone('') }
    setSavingVendor(false)
  }

  const handleAddCustomer = async () => {
    if (!currentOrg || !newCustomerName.trim()) return
    setSavingCustomer(true)
    const { data, error } = await supabase.from('customers').insert({ organization_id: currentOrg.id, display_name: newCustomerName.trim(), phone: newCustomerPhone.trim() || null }).select().single()
    if (error) { toast(error.message, 'error') } else { setCustomers(prev => [...prev, data as Customer]); setPartyId((data as any).id); setShowNewCustomer(false); setNewCustomerName(''); setNewCustomerPhone('') }
    setSavingCustomer(false)
  }

  const fetchTxns = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('job_work_transactions')
      .select('*, textile_qualities(name)')
      .eq('organization_id', currentOrg.id)
      .order('created_at', { ascending: false })
    if (error) toast('Failed to load', 'error')
    else setTransactions((data ?? []) as unknown as JobWorkTxn[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const [qRes, , cRes, vRes] = await Promise.all([
      supabase.from('textile_qualities').select('id, name').eq('organization_id', currentOrg.id),
      supabase.from('godowns').select('id, name').eq('organization_id', currentOrg.id),
      supabase.from('customers').select('id, display_name').eq('organization_id', currentOrg.id),
      supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id),
    ])
    if (qRes.data) setQualities(qRes.data as Quality[])
    if (cRes.data) setCustomers(cRes.data as Customer[])
    if (vRes.data) setVendors(vRes.data as Vendor[])
  }

  useEffect(() => { if (currentOrg) { fetchTxns(); fetchDropdowns() } }, [currentOrg])

  const openForm = () => {
    const count = transactions.length + 1
    setTxnNumber(`JW-${String(count).padStart(3, '0')}`)
    setTxnDate(todayStr()); setTxnType(tab === 'ALL' ? 'ISSUE' : tab)
    setJobType('MILL'); setPartyType('VENDOR'); setPartyId(''); setQualityId('')
    setGodownId(''); setProcessCharges(''); setRefNumber(''); setStatus('OPEN'); setNotes('')
    setLines([emptyLine()]); setShowForm(true)
  }

  const updateLine = (i: number, field: keyof JobLine, value: string | number) => {
    setLines(prev => {
      const next = [...prev]
      const l = { ...next[i], [field]: value }
      l.amount = l.takas * l.rate
      next[i] = l
      return next
    })
  }

  const handleSave = async () => {
    if (!currentOrg || !txnNumber.trim()) { toast('Transaction number required', 'error'); return }
    setSaving(true)
    const { data: txn, error } = await supabase.from('job_work_transactions').insert({
      organization_id: currentOrg.id,
      transaction_number: txnNumber.trim(),
      transaction_date: txnDate,
      transaction_type: txnType,
      job_type: jobType,
      party_type: partyType,
      party_id: partyId || null,
      quality_id: qualityId || null,
      godown_id: godownId || null,
      process_charges: processCharges || 0,
      reference_number: refNumber.trim() || null,
      status,
      notes: notes.trim() || null,
    }).select().single()

    if (error || !txn) { toast(error?.message ?? 'Failed', 'error'); setSaving(false); return }
    toast('Job work entry created!', 'success')
    setShowForm(false); fetchTxns(); setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('job_work_transactions').delete().eq('id', deleteId)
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
      res = res.filter(t => t.transaction_number.toLowerCase().includes(q) || t.job_type.toLowerCase().includes(q))
    }
    return res
  }, [transactions, tab, search])

  const partyList = partyType === 'CUSTOMER' ? customers : vendors

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            <Hammer className="h-8 w-8" />Job Work
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Mill · Cutting · Embroidery · Dyeing · All job work · {transactions.length} records</p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> New Entry
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {(['ALL', 'ISSUE', 'RECEIVE', 'BILL'] as const).map(t => (
          <div key={t} className={`border border-border border-t-4 ${t === 'ALL' ? 'border-t-primary' : t === 'ISSUE' ? 'border-t-orange-500' : t === 'RECEIVE' ? 'border-t-green-500' : 'border-t-blue-500'} p-4`}>
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-2">{t === 'ALL' ? 'Total' : t}</p>
            <p className="text-xl font-black">{t === 'ALL' ? transactions.length : transactions.filter(x => x.transaction_type === t).length}</p>
          </div>
        ))}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex border border-border divide-x divide-border">
          {(['ALL', 'ISSUE', 'RECEIVE', 'BILL', 'RETURN'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 text-xs font-black uppercase tracking-widest transition-colors ${tab === t ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..."
            className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
        </div>
      </div>

      {loading ? <TableSkeleton rows={6} cols={7} /> : filtered.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <Hammer className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No job work entries yet</p>
          <Button onClick={openForm} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest"><Plus className="mr-2 h-4 w-4" />Create First Entry</Button>
        </div>
      ) : (
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border bg-muted/30">
              {['Txn #', 'Date', 'Type', 'Job Type', 'Quality', 'Process Charges', 'Status', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y divide-border">
              {filtered.map(t => (
                <tr key={t.id} className="hover:bg-muted/40 transition-colors">
                  <td className="px-4 py-3 font-mono font-bold">{t.transaction_number}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{t.transaction_date}</td>
                  <td className="px-4 py-3"><span className={`text-[10px] font-black uppercase tracking-widest border px-2 py-1 ${TYPE_COLORS[t.transaction_type]}`}>{t.transaction_type}</span></td>
                  <td className="px-4 py-3"><span className="text-[10px] font-black uppercase tracking-widest border border-border px-1.5 py-0.5">{t.job_type}</span></td>
                  <td className="px-4 py-3 font-medium">{t.textile_qualities?.name ?? '—'}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">{t.process_charges ? fmt(t.process_charges) : '—'}</td>
                  <td className="px-4 py-3"><span className="text-[10px] font-black uppercase tracking-widest border border-border px-1.5 py-0.5">{t.status}</span></td>
                  <td className="px-4 py-3">
                    <button onClick={() => setDeleteId(t.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="New Job Work Entry" size="lg">
        <div className="space-y-5 max-h-[80vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4">
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Transaction #</label>
              <input value={txnNumber} onChange={e => setTxnNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Date</label>
              <input type="date" value={txnDate} onChange={e => setTxnDate(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Type</label>
              <select value={txnType} onChange={e => setTxnType(e.target.value as any)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                {['ISSUE', 'RECEIVE', 'BILL', 'RETURN'].map(t => <option key={t} value={t}>{t}</option>)}</select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Job Type</label>
              <select value={jobType} onChange={e => setJobType(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                {JOB_TYPES.map(j => <option key={j} value={j}>{j}</option>)}</select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Party Type</label>
              <select value={partyType} onChange={e => { setPartyType(e.target.value as any); setPartyId('') }} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="VENDOR">Vendor</option><option value="CUSTOMER">Customer</option></select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Party</label>
              <select value={partyId} onChange={e => setPartyId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select...</option>
                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select>
              {partyType === 'VENDOR' ? (
              <>{!showNewVendor ? (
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
              )}</>
              ) : (
              <>{!showNewCustomer ? (
                <button type="button" onClick={() => setShowNewCustomer(true)}
                  className="mt-1 text-xs text-primary font-bold hover:underline flex items-center gap-1">
                  <Plus className="h-3 w-3" /> Add new customer
                </button>
              ) : (
                <div className="mt-2 flex gap-2 items-center">
                  <input
                    autoFocus
                    value={newCustomerName}
                    onChange={e => setNewCustomerName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomer() } }}
                    placeholder="Name *"
                    className="flex-1 border border-primary bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <input
                    value={newCustomerPhone}
                    onChange={e => setNewCustomerPhone(e.target.value)}
                    placeholder="Phone"
                    className="w-24 border border-border bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <button type="button" onClick={handleAddCustomer} disabled={savingCustomer || !newCustomerName.trim()}
                    className="px-3 py-1 text-xs bg-primary text-white font-bold rounded-none disabled:opacity-50">
                    {savingCustomer ? '...' : 'Save'}
                  </button>
                  <button type="button" onClick={() => { setShowNewCustomer(false); setNewCustomerName('') }}
                    className="px-2 py-1 text-xs border border-border font-bold rounded-none">
                    ✕
                  </button>
                </div>
              )}</>
              )}
            </div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Quality</label>
              <select value={qualityId} onChange={e => setQualityId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">—</option>
                {qualities.map(q => <option key={q.id} value={q.id}>{q.name}</option>)}</select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Process Charges</label>
              <input type="number" min="0" step="0.01" value={processCharges} onChange={e => setProcessCharges(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Reference # (Issue Ref)</label>
              <input value={refNumber} onChange={e => setRefNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
          </div>

          {/* Line Items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-widest">Fabric Details</label>
              <button onClick={() => setLines(p => [...p, emptyLine()])} className="text-xs font-black uppercase tracking-widest text-primary hover:underline"><Plus className="inline h-3 w-3" /> Add Row</button>
            </div>
            <div className="border border-border overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className="border-b border-border bg-muted/30">
                  {['Description', 'Design No', 'Colour', 'Takas', 'Metres', 'Weight(kg)', 'Rate', 'Amount', ''].map(h => (
                    <th key={h} className="px-2 py-2 text-left font-black uppercase tracking-widest whitespace-nowrap">{h}</th>
                  ))}
                </tr></thead>
                <tbody className="divide-y divide-border">
                  {lines.map((line, i) => (
                    <tr key={i}>
                      <td className="px-1 py-1"><input value={line.description} onChange={e => updateLine(i, 'description', e.target.value)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-24" /></td>
                      <td className="px-1 py-1"><input value={line.design_number} onChange={e => updateLine(i, 'design_number', e.target.value)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-20" /></td>
                      <td className="px-1 py-1"><input value={line.colour} onChange={e => updateLine(i, 'colour', e.target.value)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-18" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" value={line.takas} onChange={e => updateLine(i, 'takas', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-16" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" step="0.01" value={line.metres} onChange={e => updateLine(i, 'metres', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-18" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" step="0.001" value={line.weight_kg} onChange={e => updateLine(i, 'weight_kg', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-18" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" step="0.01" value={line.rate} onChange={e => updateLine(i, 'rate', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-18" /></td>
                      <td className="px-2 py-1 font-mono text-right tabular-nums whitespace-nowrap">{fmt(line.amount)}</td>
                      <td className="px-1 py-1">{lines.length > 1 && <button onClick={() => setLines(p => p.filter((_, j) => j !== i))} className="text-red-500"><Trash2 className="h-3.5 w-3.5" /></button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">{saving ? 'Saving…' : 'Save Entry'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Entry" message="Delete this job work entry?" confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
