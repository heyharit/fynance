import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Plus, ClipboardList, Trash2 } from 'lucide-react'

type Quality  = { id: string; name: string }
type Customer = { id: string; display_name: string }
type Vendor   = { id: string; display_name: string }

type GreyOrder = {
  id: string
  order_number: string
  order_date: string
  order_type: 'PURCHASE' | 'SALES'
  party_type: string | null
  party_id: string | null
  quality_id: string | null
  status: string
  takas_ordered: number
  metres_ordered: number
  rate: number
  expected_date: string | null
  notes: string | null
  textile_qualities: { name: string } | null
}

const todayStr = () => new Date().toISOString().split('T')[0]

const STATUS_COLORS: Record<string, string> = {
  OPEN:      'border-blue-500 text-blue-700',
  PARTIAL:   'border-yellow-500 text-yellow-700',
  CLOSED:    'border-green-500 text-green-700',
  CANCELLED: 'border-red-500 text-red-700',
}

export function GreyOrders() {
  const { currentOrg } = useOrganization()
  const [orders, setOrders] = useState<GreyOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [tab, setTab] = useState<'PURCHASE' | 'SALES'>('PURCHASE')

  const [qualities, setQualities]   = useState<Quality[]>([])
  const [customers, setCustomers]   = useState<Customer[]>([])
  const [vendors, setVendors]       = useState<Vendor[]>([])

  const [orderNumber, setOrderNumber]   = useState('')
  const [orderDate, setOrderDate]       = useState(todayStr())
  const [orderType, setOrderType]       = useState<'PURCHASE' | 'SALES'>('PURCHASE')
  const [partyType, setPartyType]       = useState<'CUSTOMER' | 'VENDOR'>('VENDOR')
  const [partyId, setPartyId]           = useState('')
  const [qualityId, setQualityId]       = useState('')
  const [status, setStatus]             = useState('OPEN')
  const [takasOrdered, setTakasOrdered] = useState<number | ''>('')
  const [metresOrdered, setMetresOrdered] = useState<number | ''>('')
  const [rate, setRate]                 = useState<number | ''>('')
  const [expectedDate, setExpectedDate] = useState('')
  const [notes, setNotes]               = useState('')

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

  const fetchOrders = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('grey_orders')
      .select('*, textile_qualities(name)')
      .eq('organization_id', currentOrg.id)
      .order('created_at', { ascending: false })
    if (error) toast('Failed to load', 'error')
    else setOrders((data ?? []) as unknown as GreyOrder[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const [qRes, cRes, vRes] = await Promise.all([
      supabase.from('textile_qualities').select('id, name').eq('organization_id', currentOrg.id),
      supabase.from('customers').select('id, display_name').eq('organization_id', currentOrg.id),
      supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id),
    ])
    if (qRes.data) setQualities(qRes.data as Quality[])
    if (cRes.data) setCustomers(cRes.data as Customer[])
    if (vRes.data) setVendors(vRes.data as Vendor[])
  }

  useEffect(() => { if (currentOrg) { fetchOrders(); fetchDropdowns() } }, [currentOrg])

  const openForm = () => {
    const count = orders.filter(o => o.order_type === tab).length + 1
    setOrderNumber(`${tab === 'PURCHASE' ? 'GPO' : 'GSO'}-${String(count).padStart(3, '0')}`)
    setOrderDate(todayStr()); setOrderType(tab); setPartyType(tab === 'PURCHASE' ? 'VENDOR' : 'CUSTOMER')
    setPartyId(''); setQualityId(''); setStatus('OPEN')
    setTakasOrdered(''); setMetresOrdered(''); setRate(''); setExpectedDate(''); setNotes('')
    setShowForm(true)
  }

  const handleSave = async () => {
    if (!currentOrg || !orderNumber.trim()) { toast('Order number required', 'error'); return }
    setSaving(true)
    const { error } = await supabase.from('grey_orders').insert({
      organization_id: currentOrg.id,
      order_number: orderNumber.trim(),
      order_date: orderDate,
      order_type: orderType,
      party_type: partyType,
      party_id: partyId || null,
      quality_id: qualityId || null,
      status,
      takas_ordered: takasOrdered || 0,
      metres_ordered: metresOrdered || 0,
      rate: rate || 0,
      expected_date: expectedDate || null,
      notes: notes.trim() || null,
    })
    if (error) toast(error.message, 'error')
    else { toast('Grey order created!', 'success'); setShowForm(false); fetchOrders() }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('grey_orders').delete().eq('id', deleteId)
    if (error) toast(error.message, 'error')
    else { toast('Deleted', 'success'); fetchOrders() }
    setDeleteId(null); setDeleting(false)
  }

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const filtered = orders.filter(o => o.order_type === tab)
  const partyList = partyType === 'CUSTOMER' ? customers : vendors

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            <ClipboardList className="h-8 w-8" />Grey Orders
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Purchase & sales orders for grey cloth · {orders.length} total</p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> New Order
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex border border-border divide-x divide-border w-fit">
        {(['PURCHASE', 'SALES'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-6 py-2.5 text-xs font-black uppercase tracking-widest transition-colors ${tab === t ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}>
            {t === 'PURCHASE' ? 'Grey Purchase Orders' : 'Grey Sales Orders'}
          </button>
        ))}
      </div>

      {loading ? <TableSkeleton rows={6} cols={8} /> : filtered.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <ClipboardList className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No {tab.toLowerCase()} orders yet</p>
          <Button onClick={openForm} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest"><Plus className="mr-2 h-4 w-4" />Create First Order</Button>
        </div>
      ) : (
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border bg-muted/30">
              {['Order #', 'Date', 'Quality', 'Takas', 'Metres', 'Rate', 'Amount', 'Expected', 'Status', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y divide-border">
              {filtered.map(o => (
                <tr key={o.id} className="hover:bg-muted/40 transition-colors">
                  <td className="px-4 py-3 font-mono font-bold">{o.order_number}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{o.order_date}</td>
                  <td className="px-4 py-3 font-medium">{o.textile_qualities?.name ?? '—'}</td>
                  <td className="px-4 py-3 tabular-nums font-bold">{o.takas_ordered}</td>
                  <td className="px-4 py-3 tabular-nums">{o.metres_ordered?.toFixed(2)}</td>
                  <td className="px-4 py-3 font-mono">{o.rate ? fmt(o.rate) : '—'}</td>
                  <td className="px-4 py-3 font-mono font-bold">{o.rate && o.metres_ordered ? fmt(o.rate * o.metres_ordered) : '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{o.expected_date ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] font-black uppercase tracking-widest border px-1.5 py-0.5 ${STATUS_COLORS[o.status] ?? 'border-border text-muted-foreground'}`}>{o.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => setDeleteId(o.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title={`New Grey ${tab === 'PURCHASE' ? 'Purchase' : 'Sales'} Order`} size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Order Number *</label>
              <input value={orderNumber} onChange={e => setOrderNumber(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Order Date</label>
              <input type="date" value={orderDate} onChange={e => setOrderDate(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Party Type</label>
              <select value={partyType} onChange={e => { setPartyType(e.target.value as any); setPartyId('') }} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="VENDOR">Vendor / Weaver</option><option value="CUSTOMER">Customer</option></select></div>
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
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Status</label>
              <select value={status} onChange={e => setStatus(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                {['OPEN', 'PARTIAL', 'CLOSED', 'CANCELLED'].map(s => <option key={s} value={s}>{s}</option>)}</select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Takas Ordered</label>
              <input type="number" min="0" value={takasOrdered} onChange={e => setTakasOrdered(parseInt(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Metres Ordered</label>
              <input type="number" min="0" step="0.01" value={metresOrdered} onChange={e => setMetresOrdered(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Rate per Metre</label>
              <input type="number" min="0" step="0.01" value={rate} onChange={e => setRate(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Expected Date</label>
              <input type="date" value={expectedDate} onChange={e => setExpectedDate(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
          </div>
          <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary resize-none" /></div>

          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">{saving ? 'Saving…' : 'Save Order'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Grey Order" message="Delete this grey order?" confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
