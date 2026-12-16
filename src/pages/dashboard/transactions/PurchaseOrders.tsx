import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Eye, Plus, Search, ShoppingCart, Package, CheckCircle2, Trash2, TrendingUp } from 'lucide-react'

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
type Vendor = { id: string; display_name: string }
type Product = { id: string; name: string; selling_price: number; hsn_code?: string }

type LineItem = {
  product_id: string
  description: string
  qty: number
  unit: string
  unit_price: number
  tax_pct: number
  amount: number
}

type PurchaseOrder = {
  id: string
  po_number: string
  order_date: string
  expected_date: string | null
  status: string
  grand_total: number
  notes: string | null
  vendors: { display_name: string } | null
}

// â”€â”€â”€ Status config â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const STATUS_STYLES: Record<string, string> = {
  OPEN:      'border-l-4 border-blue-500 text-blue-700 bg-blue-50 dark:bg-blue-900/30',
  PARTIAL:   'border-l-4 border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-900/30',
  CLOSED:    'border-l-4 border-green-500 text-green-700 bg-green-50 dark:bg-green-900/30',
  CANCELLED: 'border-l-4 border-red-500 text-red-700 bg-red-50 dark:bg-red-900/30',
}

const STATUSES = ['ALL', 'OPEN', 'PARTIAL', 'CLOSED', 'CANCELLED']

const todayStr = () => new Date().toISOString().split('T')[0]

function calcAmount(qty: number, price: number, tax: number) {
  const sub = qty * price
  return sub + sub * (tax / 100)
}

const emptyLine = (): LineItem => ({
  product_id: '',
  description: '',
  qty: 1,
  unit: 'PCS',
  unit_price: 0,
  tax_pct: 0,
  amount: 0,
})

// â”€â”€â”€ Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export function PurchaseOrders() {
  const { currentOrg } = useOrganization()

  // List state
  const [orders, setOrders]   = useState<PurchaseOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [filter, setFilter]   = useState('ALL')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [viewLines, setViewLines] = useState<any[]>([])
  const [viewLoading, setViewLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Form state
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving]     = useState(false)
  const [transports, setTransports] = useState<{id:string,name:string}[]>([])
  const [transportId, setTransportId] = useState('')
  const [Vendors, setVendors] = useState<Vendor[]>([])
  const [products, setProducts]   = useState<Product[]>([])

  // Form fields
  const [poNumber, setpoNumber]   = useState('')
  const [VendorId, setVendorId]     = useState('')

  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [newVendorPhone, setNewVendorPhone] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)

  const [orderDate, setOrderDate]       = useState(todayStr())
  const [expectedDate, setexpectedDate] = useState('')
  const [notes, setNotes]               = useState('')
  const [lines, setLines]               = useState<LineItem[]>([emptyLine()])

  // â”€â”€ Fetch â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const fetchOrders = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('purchase_orders')
      .select('*, vendors(display_name)')
      .eq('organization_id', currentOrg.id)
      .order('created_at', { ascending: false })
    if (error) { toast('Failed to load Purchase Orders', 'error'); setLoading(false); return }
    if (data) setOrders(data as PurchaseOrder[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const [cRes, pRes] = await Promise.all([
      supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id),
      supabase.from('products').select('id, name, selling_price, hsn_code').eq('organization_id', currentOrg.id),
    ])
    if (cRes.data) setVendors(cRes.data as Vendor[])
    if (pRes.data) setProducts(pRes.data as Product[])
    const trRes = await supabase.from('transports').select('id, name').eq('organization_id', currentOrg.id)
    if (trRes.data) setTransports(trRes.data)
  }

  useEffect(() => {
    if (currentOrg) { fetchOrders(); fetchDropdowns() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentOrg])

  // â”€â”€ Form helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openForm = () => {
    const count = orders.length + 1
    setpoNumber('PO-' + String(count).padStart(3, '0'))
    setVendorId('')
    setOrderDate(todayStr())
    setexpectedDate('')
    setNotes('')
    setLines([emptyLine()])
    setShowForm(true)
  }

  const updateLine = (i: number, field: keyof LineItem, value: string | number) => {
    setLines(prev => {
      const next = [...prev]
      const line: LineItem = { ...next[i], [field]: value }
      if (field === 'product_id') {
        const prod = products.find(p => p.id === String(value))
        if (prod) {
          line.description = prod.name
          line.unit_price  = prod.selling_price
        }
      }
      line.amount = calcAmount(Number(line.qty), Number(line.unit_price), Number(line.tax_pct))
      next[i] = line
      return next
    })
  }

  
  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase
      .from('vendors')
      .insert({ organization_id: currentOrg.id, display_name: newVendorName.trim(), phone: newVendorPhone.trim() || null })
      .select('id, display_name')
      .single()
    if (error) { toast('Failed to add vendor: ' + error.message, 'error') }
    else {
      setVendors(prev => [...prev, data])
      setVendorId(data.id)
      setNewVendorName('')
      setShowNewVendor(false)
      toast('Vendor added!', 'success')
    }
    setSavingVendor(false)
  }

  const addLine    = () => setLines(prev => [...prev, emptyLine()])
  const removeLine = (i: number) => setLines(prev => prev.filter((_, idx) => idx !== i))

  // â”€â”€ Totals â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const subtotal  = lines.reduce((s, l) => s + l.qty * l.unit_price, 0)
  const taxTotal  = lines.reduce((s, l) => s + l.qty * l.unit_price * (l.tax_pct / 100), 0)
  const grandTotal = subtotal + taxTotal

  // â”€â”€ Save â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleSave = async () => {
    if (!currentOrg) return
    if (!poNumber.trim()) { toast('Order number is required', 'error'); return }
    if (!VendorId)         { toast('Please select a Vendor', 'error'); return }

    setSaving(true)
    const { data: order, error } = await supabase
      .from('purchase_orders')
      .insert({
        organization_id: currentOrg.id,
        po_number:    poNumber.trim(),
        vendor_id:     VendorId,
        order_date:      orderDate,
        expected_date:   expectedDate || null,
        notes:           notes.trim() || null,
        status:          'OPEN',
        grand_total:     grandTotal,
      })
      .select()
      .single()

    if (error || !order) {
      toast(error?.message ?? 'Failed to create order', 'error')
      setSaving(false)
      return
    }

    const lineRows = lines
      .filter(l => l.qty > 0)
      .map(l => ({
        purchase_order_id: (order as { id: string }).id,
        product_id:     l.product_id || null,
        description:    l.description,
        qty:            l.qty,
        unit:           l.unit,
        unit_price:     l.unit_price,
        tax_pct:        l.tax_pct,
        line_total: l.amount,
        amount: l.amount,
        quantity: l.qty,
        tax_rate: l.tax_pct,
        tax_amount: l.qty * l.unit_price * (l.tax_pct / 100),
        }))

    if (lineRows.length > 0) {
      const { error: lineErr } = await supabase.from('purchase_order_lines').insert(lineRows)
      if (lineErr) toast('Order saved but lines failed: ' + lineErr.message, 'warning')
    }

    toast('Purchase order created!', 'success')
    setShowForm(false)
    fetchOrders()
    setSaving(false)
  }

  // â”€â”€ Delete â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openDetail = async (id: string) => {
    setViewId(id)
    setViewLoading(true)
    const { data } = await supabase.from('purchase_order_lines').select('*, products(name, hsn_code)').eq('purchase_order_id', id)
    setViewLines(data || [])
    setViewLoading(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('purchase_orders').delete().eq('id', deleteId)
    if (error) toast('Failed to delete order: ' + error.message, 'error')
    else { toast('Purchase order deleted', 'success'); fetchOrders() }
    setDeleteId(null)
    setDeleting(false)
  }

  // â”€â”€ Filtered list â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const filtered = useMemo(() => {
    let result = orders
    if (filter !== 'ALL') result = result.filter(o => o.status === filter)
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(o =>
        o.po_number.toLowerCase().includes(q) ||
        (o.vendors?.display_name ?? '').toLowerCase().includes(q)
      )
    }
    return result
  }, [orders, filter, search])

  // â”€â”€ Stats â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const currency    = currentOrg?.currency ?? '₹'
  const fmt         = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
  const totalValue  = orders.reduce((s, o) => s + o.grand_total, 0)
  const openCount   = orders.filter(o => o.status === 'OPEN').length
  const closedCount = orders.filter(o => o.status === 'CLOSED').length

  // â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">

      {/* â”€â”€ Header â”€â”€ */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Purchase Orders</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">
            {orders.length} orders · {fmt(totalValue)} total
          </p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> New Order
        </Button>
      </div>

      {/* â”€â”€ Stats â”€â”€ */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Orders',  value: String(orders.length), icon: ShoppingCart, color: 'border-t-primary'      },
          { label: 'Open Orders',   value: String(openCount),     icon: TrendingUp,   color: 'border-t-blue-500'     },
          { label: 'Closed Orders', value: String(closedCount),   icon: CheckCircle2, color: 'border-t-green-500'    },
          { label: 'Total Value',   value: fmt(totalValue),       icon: Package,      color: 'border-t-purple-500'   },
        ].map(s => (
          <div key={s.label} className={`border border-border border-t-4 ${s.color} p-5 bg-background`}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
              <s.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-xl font-black">{s.value}</p>
          </div>
        ))}
      </div>

      {/* â”€â”€ Filters + Search â”€â”€ */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="flex border border-border divide-x divide-border rounded-none">
          {STATUSES.map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 text-xs font-black uppercase tracking-widest transition-colors ${filter === f ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}>
              {f}{f !== 'ALL' && <span className="ml-1 opacity-60">({orders.filter(o => o.status === f).length})</span>}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search orders..."
            className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
        </div>
        {(search || filter !== 'ALL') && (
          <button onClick={() => { setSearch(''); setFilter('ALL') }}
            className="text-xs font-bold text-muted-foreground hover:text-foreground underline underline-offset-2">
            Clear filters
          </button>
        )}
      </div>

      {/* â”€â”€ Table â”€â”€ */}
      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-border rounded-none p-16 text-center space-y-4">
          <ShoppingCart className="h-12 w-12 text-muted-foreground/40 mx-auto" />
          <div>
            <p className="font-black text-lg">
              {search || filter !== 'ALL' ? 'No orders match your filters' : 'No Purchase Orders yet'}
            </p>
            <p className="text-muted-foreground text-sm mt-1">
              {search || filter !== 'ALL' ? 'Try clearing the search or filter.' : 'Create your first Purchase order to get started.'}
            </p>
          </div>
          {!search && filter === 'ALL' && (
            <Button onClick={openForm} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest">
              <Plus className="mr-2 h-4 w-4" /> Create First Order
            </Button>
          )}
        </div>
      ) : (
        <div className="border border-border rounded-none overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {['Order #', 'Vendor', 'Date', 'Expected Date', 'Status', 'Grand Total', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(o => (
                <tr key={o.id} className="hover:bg-muted/40 transition-colors group">
                  <td className="px-4 py-3 font-mono font-bold">{o.po_number}</td>
                  <td className="px-4 py-3 font-medium">
                    {o.vendors?.display_name ?? <span className="text-muted-foreground italic">Unknown</span>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{o.order_date}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{o.expected_date ?? '"”'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block border text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-none ${STATUS_STYLES[o.status] ?? STATUS_STYLES.OPEN}`}>
                      {o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold">{fmt(o.grand_total)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button onClick={() => openDetail(o.id)} className="p-1.5 text-muted-foreground hover:text-primary transition-colors" title="View"><Eye className="h-4 w-4" /></button>
                      <button onClick={() => setDeleteId(o.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/20">
                <td colSpan={5} className="px-4 py-3 text-xs font-black uppercase tracking-widest text-muted-foreground">
                  {filtered.length} {filtered.length === 1 ? 'order' : 'orders'}
                </td>
                <td className="px-4 py-3 font-mono font-black">
                  {fmt(filtered.reduce((s, o) => s + o.grand_total, 0))}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* â”€â”€ Create Order Modal â”€â”€ */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="New Purchase order" size="lg">
        <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">

          {/* Order Number + Vendor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Order Number *</label>
              <input value={poNumber} onChange={e => setpoNumber(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Vendor *</label>
              <select value={VendorId} onChange={e => setVendorId(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select Vendor...</option>
                {Vendors.map(c => <option key={c.id} value={c.id}>{c.display_name}</option>)}
              </select>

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
                  <button type="button" onClick={() => { setShowNewVendor(false); setNewVendorName(''); setNewVendorPhone('') }}
                    className="px-2 py-1 text-xs border border-border font-bold rounded-none">
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Order Date *</label>
              <input type="date" value={orderDate} onChange={e => setOrderDate(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Expected Date</label>
              <input type="date" value={expectedDate} onChange={e => setexpectedDate(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
          </div>

          {/* Notes */}
          <div>
            </div>
          <div>
            <label className="block text-xs font-black uppercase tracking-widest mb-1">Transport (Optional)</label>
            <select value={transportId} onChange={e => setTransportId(e.target.value)}
              className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
              <option value="">Select Transport...</option>
              {transports.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-black uppercase tracking-widest mb-1">Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary resize-none" />
          </div>

          {/* Line Items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-widest">Line Items</label>
              <button onClick={addLine}
                className="text-xs font-black uppercase tracking-widest text-primary hover:underline flex items-center gap-1">
                <Plus className="h-3 w-3" /> Add Row
              </button>
            </div>

            <div className="border border-border rounded-none overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    {['Product', 'Description', 'Qty', 'Unit', 'Unit Price', 'Tax %', 'Amount', ''].map(h => (
                      <th key={h} className="px-2 py-2 text-left font-black uppercase tracking-widest whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lines.map((line, i) => (
                    <tr key={i}>
                      <td className="px-1 py-1">
                        <select value={line.product_id} onChange={e => updateLine(i, 'product_id', e.target.value)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none focus:border-primary w-28">
                          <option value="">"”</option>
                          {products.map(p => <option key={p.id} value={p.id}>{p.name}{p.hsn_code ? ` [${p.hsn_code}]` : ""}</option>)}
                        </select>
                      </td>
                      <td className="px-1 py-1">
                        <input value={line.description} onChange={e => updateLine(i, 'description', e.target.value)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none focus:border-primary w-28" />
                      </td>
                      <td className="px-1 py-1">
                        <input type="number" min="0" value={line.qty}
                          onChange={e => updateLine(i, 'qty', parseFloat(e.target.value) || 0)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none focus:border-primary w-14 tabular-nums" />
                      </td>
                      <td className="px-1 py-1">
                        <input value={line.unit} onChange={e => updateLine(i, 'unit', e.target.value)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none focus:border-primary w-14" />
                      </td>
                      <td className="px-1 py-1">
                        <input type="number" min="0" step="0.01" value={line.unit_price}
                          onChange={e => updateLine(i, 'unit_price', parseFloat(e.target.value) || 0)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none focus:border-primary w-20 tabular-nums" />
                      </td>
                      <td className="px-1 py-1">
                        <input type="number" min="0" max="100" step="0.1" value={line.tax_pct}
                          onChange={e => updateLine(i, 'tax_pct', parseFloat(e.target.value) || 0)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none focus:border-primary w-14 tabular-nums" />
                      </td>
                      <td className="px-2 py-1 font-mono tabular-nums text-right whitespace-nowrap">
                        {line.amount.toFixed(2)}
                      </td>
                      <td className="px-1 py-1">
                        {lines.length > 1 && (
                          <button onClick={() => removeLine(i)}
                            className="text-red-500 hover:text-red-700 transition-colors">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="mt-3 flex flex-col items-end gap-1 text-sm">
              <div className="flex gap-8 text-muted-foreground">
                <span className="font-black uppercase tracking-widest text-xs w-24 text-right">Subtotal</span>
                <span className="font-mono tabular-nums w-32 text-right">{fmt(subtotal)}</span>
              </div>
              <div className="flex gap-8 text-muted-foreground">
                <span className="font-black uppercase tracking-widest text-xs w-24 text-right">Tax</span>
                <span className="font-mono tabular-nums w-32 text-right">{fmt(taxTotal)}</span>
              </div>
              <div className="flex gap-8 border-t border-border pt-1">
                <span className="font-black uppercase tracking-widest text-xs w-24 text-right">Grand Total</span>
                <span className="font-mono font-black tabular-nums w-32 text-right">{fmt(grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)}
              className="rounded-none font-black uppercase tracking-widest px-6">
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}
              className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">
              {saving ? 'Saving…' : 'Save Order'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* â”€â”€ Confirm Delete â”€â”€ */}
      
      {viewId && (() => {
        const rec = orders.find((x: any) => x.id === viewId)
        if (!rec) return null
        return (
          <Modal open={!!viewId} onClose={() => { setViewId(null); setViewLines([]) }} title={`Detail: ${(rec as any).po_number}`} size="lg">
            <div className="space-y-4 p-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Vendor</p><p className="font-bold mt-1">{String((rec as any).vendors?.display_name ?? '—')}</p></div>
                <div><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Order Date</p><p className="font-bold mt-1">{String((rec as any).order_date ?? '—')}</p></div>
                <div><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Expected Date</p><p className="font-bold mt-1">{String((rec as any).expected_date ?? '—')}</p></div>
                <div><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Status</p><p className="font-bold mt-1">{String((rec as any).status ?? '—')}</p></div>
                <div><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Grand Total</p><p className="font-bold mt-1">{String((rec as any).grand_total ?? '—')}</p></div>
              </div>
              {viewLines.length > 0 && (
                <div className="border-t border-border pt-4">
                  <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Line Items</p>
                  {viewLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead><tr className="border-b border-border bg-muted/20">{['Product','HSN','Qty','Rate','Amount'].map(h => <th key={h} className="text-left px-3 py-2 text-xs font-black uppercase tracking-widest">{h}</th>)}</tr></thead>
                        <tbody className="divide-y divide-border">
                          {viewLines.map((l: any, i: number) => (
                            <tr key={i} className="hover:bg-muted/20">
                              <td className="px-3 py-2 font-medium">{l.products?.name || l.description || '—'}</td>
                              <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{l.products?.hsn_code || '—'}</td>
                              <td className="px-3 py-2 tabular-nums">{l.qty ?? l.quantity ?? l.takas ?? '—'}</td>
                              <td className="px-3 py-2 tabular-nums">{currentOrg?.currency}{Number(l.unit_price ?? l.rate ?? 0).toFixed(2)}</td>
                              <td className="px-3 py-2 tabular-nums font-bold">{currentOrg?.currency}{Number(l.amount ?? l.line_total ?? (l.takas ?? 0) * (l.rate || 0)).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
              {viewLines.length === 0 && !viewLoading && (
                <p className="text-sm text-muted-foreground border-t border-border pt-3">No line items recorded.</p>
              )}
            </div>
          </Modal>
        )
      })()}

      <ConfirmDialog
        open={!!deleteId}
        title="Delete Purchase order"
        message="This will permanently delete the Purchase order and all its line items. This action cannot be undone."
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}

