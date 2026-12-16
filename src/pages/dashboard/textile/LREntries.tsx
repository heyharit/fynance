import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Plus, Truck, Trash2, Search } from 'lucide-react'

type Customer = { id: string; display_name: string }
type Vendor   = { id: string; display_name: string }

type LREntry = {
  id: string
  lr_number: string
  lr_date: string
  lr_type: 'INWARD' | 'OUTWARD'
  transporter_name: string | null
  from_location: string | null
  to_location: string | null
  party_type: string | null
  party_id: string | null
  packages: number | null
  weight_kg: number | null
  freight_amount: number | null
  status: string
  notes: string | null
}

const todayStr = () => new Date().toISOString().split('T')[0]

const STATUS_COLORS: Record<string, string> = {
  PENDING:    'border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-900/20',
  RECEIVED:   'border-green-500 text-green-700 bg-green-50 dark:bg-green-900/20',
  DISPATCHED: 'border-blue-500 text-blue-700 bg-blue-50 dark:bg-blue-900/20',
}

export function LREntries() {
  const { currentOrg } = useOrganization()
  const [entries, setEntries] = useState<LREntry[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'ALL' | 'INWARD' | 'OUTWARD'>('ALL')
  const [search, setSearch] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)

  const [customers, setCustomers] = useState<Customer[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])

  const [lrNumber, setLrNumber]               = useState('')
  const [lrDate, setLrDate]                   = useState(todayStr())
  const [lrType, setLrType]                   = useState<'INWARD' | 'OUTWARD'>('INWARD')
  const [transporterName, setTransporterName] = useState('')
  const [fromLocation, setFromLocation]       = useState('')
  const [toLocation, setToLocation]           = useState('')
  const [partyType, setPartyType]             = useState<'CUSTOMER' | 'VENDOR'>('VENDOR')
  const [partyId, setPartyId]                 = useState('')
  const [packages, setPackages]               = useState<number | ''>('')
  const [weightKg, setWeightKg]               = useState<number | ''>('')
  const [freightAmount, setFreightAmount]     = useState<number | ''>('')
  const [status, setStatus]                   = useState('PENDING')
  const [notes, setNotes]                     = useState('')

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

  const fetchEntries = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('lr_entries')
      .select('*')
      .eq('organization_id', currentOrg.id)
      .order('lr_date', { ascending: false })
    if (error) toast('Failed to load LR entries', 'error')
    else setEntries((data ?? []) as LREntry[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const [cRes, vRes] = await Promise.all([
      supabase.from('customers').select('id, display_name').eq('organization_id', currentOrg.id),
      supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id),
    ])
    if (cRes.data) setCustomers(cRes.data as Customer[])
    if (vRes.data) setVendors(vRes.data as Vendor[])
  }

  useEffect(() => { if (currentOrg) { fetchEntries(); fetchDropdowns() } }, [currentOrg])

  const openForm = () => {
    const count = entries.length + 1
    setLrNumber(`LR-${String(count).padStart(3, '0')}`)
    setLrDate(todayStr()); setLrType(tab === 'ALL' ? 'INWARD' : tab)
    setTransporterName(''); setFromLocation(''); setToLocation('')
    setPartyType('VENDOR'); setPartyId(''); setPackages(''); setWeightKg('')
    setFreightAmount(''); setStatus('PENDING'); setNotes('')
    setShowForm(true)
  }

  const handleSave = async () => {
    if (!currentOrg || !lrNumber.trim()) { toast('LR Number required', 'error'); return }
    setSaving(true)
    const { error } = await supabase.from('lr_entries').insert({
      organization_id: currentOrg.id,
      lr_number: lrNumber.trim(),
      lr_date: lrDate,
      lr_type: lrType,
      transporter_name: transporterName.trim() || null,
      from_location: fromLocation.trim() || null,
      to_location: toLocation.trim() || null,
      party_type: partyType,
      party_id: partyId || null,
      packages: packages || null,
      weight_kg: weightKg || null,
      freight_amount: freightAmount || null,
      status,
      notes: notes.trim() || null,
    })
    if (error) toast(error.message, 'error')
    else { toast('LR entry created!', 'success'); setShowForm(false); fetchEntries() }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('lr_entries').delete().eq('id', deleteId)
    if (error) toast(error.message, 'error')
    else { toast('Deleted', 'success'); fetchEntries() }
    setDeleteId(null); setDeleting(false)
  }

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const filtered = useMemo(() => {
    let res = tab === 'ALL' ? entries : entries.filter(e => e.lr_type === tab)
    if (search.trim()) {
      const q = search.toLowerCase()
      res = res.filter(e => e.lr_number.toLowerCase().includes(q) || (e.transporter_name ?? '').toLowerCase().includes(q) || (e.from_location ?? '').toLowerCase().includes(q))
    }
    return res
  }, [entries, tab, search])

  const partyList = partyType === 'CUSTOMER' ? customers : vendors

  const totalFreight = filtered.reduce((s, e) => s + (e.freight_amount ?? 0), 0)
  const pendingCount = entries.filter(e => e.status === 'PENDING').length

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            <Truck className="h-8 w-8" />LR Entries
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Lorry Receipt tracking — inward & outward · {entries.length} records</p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> New LR Entry
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total LRs',   value: String(entries.length),                                        color: 'border-t-primary' },
          { label: 'Inward',      value: String(entries.filter(e => e.lr_type === 'INWARD').length),    color: 'border-t-green-500' },
          { label: 'Outward',     value: String(entries.filter(e => e.lr_type === 'OUTWARD').length),   color: 'border-t-blue-500' },
          { label: 'Pending',     value: String(pendingCount),                                          color: 'border-t-yellow-500' },
        ].map(c => (
          <div key={c.label} className={`border border-border border-t-4 ${c.color} p-4`}>
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-2">{c.label}</p>
            <p className="text-xl font-black">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex border border-border divide-x divide-border">
          {(['ALL', 'INWARD', 'OUTWARD'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-5 py-2 text-xs font-black uppercase tracking-widest transition-colors ${tab === t ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search LR, transporter..."
            className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
        </div>
      </div>

      {loading ? <TableSkeleton rows={6} cols={9} /> : filtered.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <Truck className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No LR entries yet</p>
          <Button onClick={openForm} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest"><Plus className="mr-2 h-4 w-4" />Create First LR Entry</Button>
        </div>
      ) : (
        <>
          <div className="border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border bg-muted/30">
                {['LR #', 'Date', 'Type', 'Transporter', 'From → To', 'Packages', 'Weight(kg)', 'Freight', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-border">
                {filtered.map(e => (
                  <tr key={e.id} className="hover:bg-muted/40 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold">{e.lr_number}</td>
                    <td className="px-4 py-3 text-muted-foreground tabular-nums">{e.lr_date}</td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] font-black uppercase tracking-widest border px-2 py-1 ${e.lr_type === 'INWARD' ? 'border-green-500 text-green-700 bg-green-50' : 'border-blue-500 text-blue-700 bg-blue-50'}`}>{e.lr_type}</span>
                    </td>
                    <td className="px-4 py-3 font-medium">{e.transporter_name ?? '—'}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">
                      {[e.from_location, e.to_location].filter(Boolean).join(' → ') || '—'}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{e.packages ?? '—'}</td>
                    <td className="px-4 py-3 tabular-nums">{e.weight_kg != null ? `${e.weight_kg} kg` : '—'}</td>
                    <td className="px-4 py-3 font-mono">{e.freight_amount != null ? fmt(e.freight_amount) : '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] font-black uppercase tracking-widest border px-1.5 py-0.5 ${STATUS_COLORS[e.status] ?? 'border-border text-muted-foreground'}`}>{e.status}</span>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => setDeleteId(e.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
              {totalFreight > 0 && (
                <tfoot><tr className="border-t-2 border-border bg-muted/20">
                  <td colSpan={7} className="px-4 py-2 text-xs font-black uppercase tracking-widest">Total Freight</td>
                  <td className="px-4 py-2 font-mono font-black">{fmt(totalFreight)}</td>
                  <td colSpan={2} />
                </tr></tfoot>
              )}
            </table>
          </div>
        </>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="New LR Entry" size="lg">
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4">
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">LR Number *</label>
              <input value={lrNumber} onChange={e => setLrNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">LR Date</label>
              <input type="date" value={lrDate} onChange={e => setLrDate(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Type</label>
              <select value={lrType} onChange={e => setLrType(e.target.value as any)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="INWARD">INWARD</option><option value="OUTWARD">OUTWARD</option></select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Transporter</label>
              <input value={transporterName} onChange={e => setTransporterName(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">From</label>
              <input value={fromLocation} onChange={e => setFromLocation(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">To</label>
              <input value={toLocation} onChange={e => setToLocation(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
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
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Status</label>
              <select value={status} onChange={e => setStatus(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                {['PENDING', 'RECEIVED', 'DISPATCHED'].map(s => <option key={s} value={s}>{s}</option>)}</select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Packages</label>
              <input type="number" min="0" value={packages} onChange={e => setPackages(parseInt(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Weight (kg)</label>
              <input type="number" min="0" step="0.001" value={weightKg} onChange={e => setWeightKg(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Freight Amount</label>
              <input type="number" min="0" step="0.01" value={freightAmount} onChange={e => setFreightAmount(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
          </div>
          <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary resize-none" /></div>

          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">{saving ? 'Saving…' : 'Save LR Entry'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete LR Entry" message="Delete this LR entry?" confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
