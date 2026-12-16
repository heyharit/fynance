import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Plus, Layers, Trash2, Search } from 'lucide-react'

type Quality = { id: string; name: string }
type Godown  = { id: string; name: string }
type Customer = { id: string; display_name: string }
type Vendor   = { id: string; display_name: string }

type ChallanLine = {
  design_number: string
  colour: string
  takas: number
  metres: number
  weight_kg: number
  rate: number
  amount: number
}

type GreyChallan = {
  id: string
  challan_number: string
  challan_date: string
  challan_type: 'INWARD' | 'OUTWARD' | 'TRANSFER' | 'RETURN'
  sub_type: string | null
  party_type: 'CUSTOMER' | 'VENDOR' | null
  party_id: string | null
  quality_id: string | null
  godown_id: string | null
  vehicle_number: string | null
  lr_number: string | null
  status: string
  total_takas: number
  total_metres: number
  total_weight: number
  grand_total: number
  textile_qualities: { name: string } | null
  godowns: { name: string } | null
}

const TYPE_STYLES: Record<string, string> = {
  INWARD:   'border-l-4 border-green-500 text-green-700 bg-green-50 dark:bg-green-900/20',
  OUTWARD:  'border-l-4 border-blue-500 text-blue-700 bg-blue-50 dark:bg-blue-900/20',
  TRANSFER: 'border-l-4 border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-900/20',
  RETURN:   'border-l-4 border-red-500 text-red-700 bg-red-50 dark:bg-red-900/20',
}

const todayStr = () => new Date().toISOString().split('T')[0]
const emptyLine = (): ChallanLine => ({ design_number: '', colour: '', takas: 1, metres: 0, weight_kg: 0, rate: 0, amount: 0 })

export function GreyChallans() {
  const { currentOrg } = useOrganization()
  const [challans, setChallans] = useState<GreyChallan[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'ALL' | 'INWARD' | 'OUTWARD' | 'TRANSFER' | 'RETURN'>('ALL')
  const [search, setSearch] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)

  const [qualities, setQualities] = useState<Quality[]>([])
  const [godowns, setGodowns] = useState<Godown[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])

  // Form state
  const [challanNumber, setChallanNumber] = useState('')
  const [challanDate, setChallanDate] = useState(todayStr())
  const [challanType, setChallanType] = useState<'INWARD' | 'OUTWARD' | 'TRANSFER' | 'RETURN'>('INWARD')
  const [subType, setSubType] = useState('')
  const [partyType, setPartyType] = useState<'CUSTOMER' | 'VENDOR'>('VENDOR')
  const [partyId, setPartyId] = useState('')
  const [qualityId, setQualityId] = useState('')
  const [godownId, setGodownId] = useState('')
  const [vehicleNumber, setVehicleNumber] = useState('')
  const [lrNumber, setLrNumber] = useState('')
  const [lines, setLines] = useState<ChallanLine[]>([emptyLine()])

  // Quick-add vendor/customer
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [newVendorPhone, setNewVendorPhone] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)

  const fetchChallans = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('grey_challans')
      .select('*, textile_qualities(name), godowns(name)')
      .eq('organization_id', currentOrg.id)
      .order('created_at', { ascending: false })
    if (error) toast('Failed to load', 'error')
    else setChallans((data ?? []) as unknown as GreyChallan[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const [qRes, gRes, cRes, vRes] = await Promise.all([
      supabase.from('textile_qualities').select('id, name').eq('organization_id', currentOrg.id),
      supabase.from('godowns').select('id, name').eq('organization_id', currentOrg.id),
      supabase.from('customers').select('id, display_name').eq('organization_id', currentOrg.id),
      supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id),
    ])
    if (qRes.data) setQualities(qRes.data as Quality[])
    if (gRes.data) setGodowns(gRes.data as Godown[])
    if (cRes.data) setCustomers(cRes.data as Customer[])
    if (vRes.data) setVendors(vRes.data as Vendor[])
  }

  useEffect(() => { if (currentOrg) { fetchChallans(); fetchDropdowns() } }, [currentOrg])

  const openForm = () => {
    const count = challans.length + 1
    const pfx = tab === 'INWARD' ? 'GCI' : tab === 'OUTWARD' ? 'GCO' : tab === 'TRANSFER' ? 'GCT' : 'GCR'
    setChallanNumber(`${pfx}-${String(count).padStart(3, '0')}`)
    setChallanDate(todayStr()); setChallanType(tab === 'ALL' ? 'INWARD' : tab)
    setSubType(''); setPartyType('VENDOR'); setPartyId(''); setQualityId('')
    setGodownId(''); setVehicleNumber(''); setLrNumber('')
    setLines([emptyLine()]); setShowForm(true)
  }

  const updateLine = (i: number, field: keyof ChallanLine, value: string | number) => {
    setLines(prev => {
      const next = [...prev]
      const l = { ...next[i], [field]: value }
      l.amount = l.takas * l.rate
      next[i] = l
      return next
    })
  }

  const totalTakas   = lines.reduce((s, l) => s + Number(l.takas), 0)
  const totalMetres  = lines.reduce((s, l) => s + Number(l.metres), 0)
  const totalWeight  = lines.reduce((s, l) => s + Number(l.weight_kg), 0)
  const grandTotal   = lines.reduce((s, l) => s + l.amount, 0)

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

  const handleSave = async () => {
    if (!currentOrg) return
    if (!challanNumber.trim()) { toast('Challan number required', 'error'); return }
    setSaving(true)
    const { data: ch, error } = await supabase.from('grey_challans').insert({
      organization_id: currentOrg.id,
      challan_number: challanNumber.trim(),
      challan_date: challanDate,
      challan_type: challanType,
      sub_type: subType.trim() || null,
      party_type: partyType,
      party_id: partyId || null,
      quality_id: qualityId || null,
      godown_id: godownId || null,
      vehicle_number: vehicleNumber.trim() || null,
      lr_number: lrNumber.trim() || null,
      status: 'OPEN',
      notes: null,
    }).select().single()

    if (error || !ch) { toast(error?.message ?? 'Failed', 'error'); setSaving(false); return }

    const lineRows = lines.filter(l => l.takas > 0).map(l => ({
      grey_challan_id: (ch as { id: string }).id,
      design_number: l.design_number || null,
      colour: l.colour || null,
      takas: l.takas,
      metres: l.metres,
      weight_kg: l.weight_kg,
      rate: l.rate,
      amount: l.amount,
    }))
    if (lineRows.length) await supabase.from('grey_challan_lines').insert(lineRows)

    toast('Grey challan created!', 'success')
    setShowForm(false); fetchChallans(); setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('grey_challans').delete().eq('id', deleteId)
    if (error) toast(error.message, 'error')
    else { toast('Challan deleted', 'success'); fetchChallans() }
    setDeleteId(null); setDeleting(false)
  }

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const filtered = useMemo(() => {
    let res = tab === 'ALL' ? challans : challans.filter(c => c.challan_type === tab)
    if (search.trim()) {
      const q = search.toLowerCase()
      res = res.filter(c => c.challan_number.toLowerCase().includes(q) || (c.textile_qualities?.name ?? '').toLowerCase().includes(q))
    }
    return res
  }, [challans, tab, search])

  const partyList = partyType === 'CUSTOMER' ? customers : vendors
  const SUB_TYPES = ['FROM WEAVER', 'TO MILL', 'FROM MILL', 'JOB WORK', 'SALES', 'RETURN', 'TRANSFER', 'OTHER']

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            <Layers className="h-8 w-8" />Grey Challans
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Grey cloth movement tracking · {challans.length} records</p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> New Challan
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {(['ALL', 'INWARD', 'OUTWARD', 'TRANSFER'] as const).map(t => (
          <div key={t} className={`border border-border border-t-4 ${t === 'ALL' ? 'border-t-primary' : t === 'INWARD' ? 'border-t-green-500' : t === 'OUTWARD' ? 'border-t-blue-500' : 'border-t-yellow-500'} p-4`}>
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-2">{t}</p>
            <p className="text-xl font-black">{t === 'ALL' ? challans.length : challans.filter(c => c.challan_type === t).length}</p>
          </div>
        ))}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex border border-border divide-x divide-border">
          {(['ALL', 'INWARD', 'OUTWARD', 'TRANSFER', 'RETURN'] as const).map(t => (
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

      {loading ? <TableSkeleton rows={6} cols={8} /> : filtered.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <Layers className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No grey challans</p>
          <Button onClick={openForm} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest"><Plus className="mr-2 h-4 w-4" />Create First Challan</Button>
        </div>
      ) : (
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border bg-muted/30">
              {['Challan #', 'Date', 'Type', 'Sub-type', 'Quality', 'Godown', 'Takas', 'Metres', 'Amount', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y divide-border">
              {filtered.map(c => (
                <tr key={c.id} className="hover:bg-muted/40 transition-colors">
                  <td className="px-4 py-3 font-mono font-bold">{c.challan_number}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{c.challan_date}</td>
                  <td className="px-4 py-3"><span className={`text-[10px] font-black uppercase tracking-widest border px-2 py-1 ${TYPE_STYLES[c.challan_type]}`}>{c.challan_type}</span></td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{c.sub_type ?? '—'}</td>
                  <td className="px-4 py-3 font-medium">{c.textile_qualities?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.godowns?.name ?? '—'}</td>
                  <td className="px-4 py-3 font-mono font-bold tabular-nums">{c.total_takas}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">{c.total_metres?.toFixed(2)}</td>
                  <td className="px-4 py-3 font-mono font-bold">{fmt(c.grand_total)}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => setDeleteId(c.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="New Grey Challan" size="lg">
        <div className="space-y-5 max-h-[80vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Challan Number *</label>
              <input value={challanNumber} onChange={e => setChallanNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Date</label>
              <input type="date" value={challanDate} onChange={e => setChallanDate(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Challan Type</label>
              <select value={challanType} onChange={e => setChallanType(e.target.value as any)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                {['INWARD', 'OUTWARD', 'TRANSFER', 'RETURN'].map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Sub-type</label>
              <select value={subType} onChange={e => setSubType(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select or type...</option>
                {SUB_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Quality</label>
              <select value={qualityId} onChange={e => setQualityId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select quality...</option>
                {qualities.map(q => <option key={q.id} value={q.id}>{q.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Godown</label>
              <select value={godownId} onChange={e => setGodownId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select godown...</option>
                {godowns.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Party Type</label>
              <select value={partyType} onChange={e => { setPartyType(e.target.value as any); setPartyId('') }} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="VENDOR">Vendor / Weaver</option>
                <option value="CUSTOMER">Customer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Party</label>
              <select value={partyId} onChange={e => setPartyId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select party...</option>
                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}
              </select>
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
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Vehicle No.</label>
              <input value={vehicleNumber} onChange={e => setVehicleNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">LR Number</label>
              <input value={lrNumber} onChange={e => setLrNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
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
                  {['Design No', 'Colour', 'Takas', 'Metres', 'Weight(kg)', 'Rate/Taka', 'Amount', ''].map(h => (
                    <th key={h} className="px-2 py-2 text-left font-black uppercase tracking-widest whitespace-nowrap">{h}</th>
                  ))}
                </tr></thead>
                <tbody className="divide-y divide-border">
                  {lines.map((line, i) => (
                    <tr key={i}>
                      <td className="px-1 py-1"><input value={line.design_number} onChange={e => updateLine(i, 'design_number', e.target.value)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-24" /></td>
                      <td className="px-1 py-1"><input value={line.colour} onChange={e => updateLine(i, 'colour', e.target.value)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-20" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" value={line.takas} onChange={e => updateLine(i, 'takas', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-16 tabular-nums" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" step="0.01" value={line.metres} onChange={e => updateLine(i, 'metres', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-20 tabular-nums" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" step="0.001" value={line.weight_kg} onChange={e => updateLine(i, 'weight_kg', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-20 tabular-nums" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" step="0.01" value={line.rate} onChange={e => updateLine(i, 'rate', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-20 tabular-nums" /></td>
                      <td className="px-2 py-1 font-mono text-right tabular-nums whitespace-nowrap">{fmt(line.amount)}</td>
                      <td className="px-1 py-1">{lines.length > 1 && <button onClick={() => setLines(p => p.filter((_, j) => j !== i))} className="text-red-500 hover:text-red-700"><Trash2 className="h-3.5 w-3.5" /></button>}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr className="border-t-2 border-border bg-muted/20 font-black">
                  <td colSpan={2} className="px-2 py-2 text-xs uppercase tracking-widest">Totals</td>
                  <td className="px-2 py-2 font-mono tabular-nums">{totalTakas}</td>
                  <td className="px-2 py-2 font-mono tabular-nums">{totalMetres.toFixed(2)}</td>
                  <td className="px-2 py-2 font-mono tabular-nums">{totalWeight.toFixed(3)}</td>
                  <td />
                  <td className="px-2 py-2 font-mono text-right tabular-nums">{fmt(grandTotal)}</td>
                  <td />
                </tr></tfoot>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">{saving ? 'Saving…' : 'Save Challan'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Grey Challan" message="Delete this challan permanently?" confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
