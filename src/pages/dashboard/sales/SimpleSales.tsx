import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Plus, ShoppingBag, Banknote, Trash2, Search } from 'lucide-react'

type Customer = { id: string; display_name: string }
type Product = { id: string; name: string; selling_price: number; hsn_code?: string }

type LineItem = {
  product_id: string
  description: string
  qty: number
  unit: string
  rate: number
  discount_pct: number
  tax_rate: number
  tax_amount: number
  line_total: number
}

type QuickSale = {
  id: string
  sale_number: string
  sale_date: string
  sale_type: 'SIMPLE' | 'CASH'
  grand_total: number
  payment_mode: string
  customer_name: string | null
  customers: { display_name: string } | null
}

const todayStr = () => new Date().toISOString().split('T')[0]

const emptyLine = (): LineItem => ({
  product_id: '', description: '', qty: 1, unit: 'PCS',
  rate: 0, discount_pct: 0, tax_rate: 0, tax_amount: 0, line_total: 0
})

function calcLine(l: LineItem): LineItem {
  const base = l.qty * l.rate
  const afterDiscount = base - (base * l.discount_pct / 100)
  const tax = afterDiscount * l.tax_rate / 100
  return { ...l, tax_amount: tax, line_total: afterDiscount + tax }
}

export function SimpleSales() {
  const { currentOrg } = useOrganization()
  const [sales, setSales] = useState<QuickSale[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'SIMPLE' | 'CASH'>('SIMPLE')
  const [search, setSearch] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Form
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])

  // Customer quick-add
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)
  const [customerId, setCustomerId] = useState('')
  const [walkInName, setWalkInName] = useState('')
  const [saleDate, setSaleDate] = useState(todayStr())
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [lines, setLines] = useState<LineItem[]>([emptyLine()])
  const [amountReceived, setAmountReceived] = useState<number | ''>('')

  const fetchSales = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('quick_sales')
      .select('id, sale_number, sale_date, sale_type, grand_total, payment_mode, customer_name, customers(display_name)')
      .eq('organization_id', currentOrg.id)
      .order('created_at', { ascending: false })
    if (error) { toast('Failed to load sales', 'error'); setLoading(false); return }
    setSales((data ?? []) as unknown as QuickSale[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const [cRes, pRes] = await Promise.all([
      supabase.from('customers').select('id, display_name').eq('organization_id', currentOrg.id),
      supabase.from('products').select('id, name, selling_price, hsn_code').eq('organization_id', currentOrg.id),
    ])
    if (cRes.data) setCustomers(cRes.data as Customer[])
    if (pRes.data) setProducts(pRes.data as Product[])
  }

  useEffect(() => { if (currentOrg) { fetchSales(); fetchDropdowns() } }, [currentOrg])

  const openForm = () => {
    setCustomerId(''); setWalkInName(''); setSaleDate(todayStr())
    setPaymentMode('CASH'); setLines([emptyLine()]); setAmountReceived('')
    setShowForm(true)
  }

  const updateLine = (i: number, field: keyof LineItem, value: string | number) => {
    setLines(prev => {
      const next = [...prev]
      let line = { ...next[i], [field]: value }
      if (field === 'product_id') {
        const prod = products.find(p => p.id === String(value))
        if (prod) { line.description = prod.name; line.rate = prod.selling_price }
      }
      next[i] = calcLine(line)
      return next
    })
  }

  const subtotal    = lines.reduce((s, l) => s + l.qty * l.rate * (1 - l.discount_pct / 100), 0)
  const totalTax    = lines.reduce((s, l) => s + l.tax_amount, 0)
  const grandTotal  = subtotal + totalTax
  const changeDue   = typeof amountReceived === 'number' ? amountReceived - grandTotal : 0

  // ── Quick-add customer ─────────────────────────────────────────────────────
  const handleAddCustomer = async () => {
    if (!currentOrg || !newCustomerName.trim()) return
    setSavingCustomer(true)
    const { data, error } = await supabase
      .from('customers')
      .insert({ organization_id: currentOrg.id, display_name: newCustomerName.trim(), phone: newCustomerPhone.trim() || null })
      .select('id, display_name')
      .single()
    if (error) { toast('Failed to add customer: ' + error.message, 'error') }
    else {
      setCustomers(prev => [...prev, data])
      setCustomerId(data.id)
      setNewCustomerName('')
      setShowNewCustomer(false)
      toast('Customer added!', 'success')
    }
    setSavingCustomer(false)
  }

  const handleSave = async () => {
    if (!currentOrg) return
    if (lines.every(l => !l.description && !l.product_id)) { toast('Add at least one item', 'error'); return }
    if (grandTotal <= 0) { toast('Total must be greater than zero', 'error'); return }

    setSaving(true)
    const saleNumber = `${tab === 'SIMPLE' ? 'SS' : 'CS'}-${String(sales.filter(s => s.sale_type === tab).length + 1).padStart(3, '0')}`
    const { data: sale, error } = await supabase.from('quick_sales').insert({
      organization_id: currentOrg.id,
      sale_number: saleNumber,
      sale_date: saleDate,
      sale_type: tab,
      customer_id: customerId || null,
      customer_name: !customerId && walkInName.trim() ? walkInName.trim() : null,
      payment_mode: paymentMode,
      subtotal,
      tax_total: totalTax,
      grand_total: grandTotal,
      amount_received: typeof amountReceived === 'number' ? amountReceived : grandTotal,
      change_due: Math.max(0, changeDue),
    }).select().single()

    if (error || !sale) { toast(error?.message ?? 'Failed to save', 'error'); setSaving(false); return }

    const lineRows = lines.filter(l => l.qty > 0 && (l.description || l.product_id)).map(l => ({
      quick_sale_id: (sale as { id: string }).id,
      product_id: l.product_id || null,
      description: l.description,
      quantity: l.qty,
      unit: l.unit,
      rate: l.rate,
      discount_pct: l.discount_pct,
      tax_rate: l.tax_rate,
      tax_amount: l.tax_amount,
      line_total: l.line_total,
    }))
    if (lineRows.length) await supabase.from('quick_sale_lines').insert(lineRows)

    toast(`${tab === 'SIMPLE' ? 'Simple' : 'Cash'} sale recorded!`, 'success')
    setShowForm(false)
    fetchSales()
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('quick_sales').delete().eq('id', deleteId)
    if (error) toast('Delete failed: ' + error.message, 'error')
    else { toast('Sale deleted', 'success'); fetchSales() }
    setDeleteId(null); setDeleting(false)
  }

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const filtered = useMemo(() => {
    let res = sales.filter(s => s.sale_type === tab)
    if (search.trim()) {
      const q = search.toLowerCase()
      res = res.filter(s => s.sale_number.toLowerCase().includes(q) || (s.customers?.display_name ?? s.customer_name ?? '').toLowerCase().includes(q))
    }
    return res
  }, [sales, tab, search])

  const todaySales = sales.filter(s => s.sale_date === todayStr()).reduce((sum, s) => sum + s.grand_total, 0)

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            {tab === 'SIMPLE' ? <ShoppingBag className="h-8 w-8" /> : <Banknote className="h-8 w-8" />}
            {tab === 'SIMPLE' ? 'Simple Sales' : 'Cash Sales'}
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Quick POS-style sales · {filtered.length} records</p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> New {tab === 'SIMPLE' ? 'Simple' : 'Cash'} Sale
        </Button>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Today's Sales",  value: fmt(todaySales),                                            color: 'border-t-green-500' },
          { label: 'Total Sales',    value: String(sales.length),                                        color: 'border-t-primary' },
          { label: 'Simple Sales',   value: String(sales.filter(s => s.sale_type === 'SIMPLE').length), color: 'border-t-blue-500' },
          { label: 'Cash Sales',     value: String(sales.filter(s => s.sale_type === 'CASH').length),   color: 'border-t-yellow-500' },
        ].map(c => (
          <div key={c.label} className={`border border-border border-t-4 ${c.color} p-5 bg-background`}>
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-2">{c.label}</p>
            <p className="text-xl font-black tabular-nums">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex border border-border divide-x divide-border">
          {(['SIMPLE', 'CASH'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-6 py-2.5 text-xs font-black uppercase tracking-widest transition-colors flex items-center gap-2 ${tab === t ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}>
              {t === 'SIMPLE' ? <ShoppingBag className="h-3.5 w-3.5" /> : <Banknote className="h-3.5 w-3.5" />}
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

      {/* Table */}
      {loading ? <TableSkeleton rows={6} cols={7} /> : filtered.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-4">
          <ShoppingBag className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No {tab === 'SIMPLE' ? 'simple' : 'cash'} sales yet</p>
          <Button onClick={openForm} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest">
            <Plus className="mr-2 h-4 w-4" /> Create First Sale
          </Button>
        </div>
      ) : (
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {['Sale #', 'Date', 'Customer', 'Items', 'Grand Total', 'Mode', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(s => (
                <tr key={s.id} className="hover:bg-muted/40 transition-colors">
                  <td className="px-4 py-3 font-mono font-bold">{s.sale_number}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{s.sale_date}</td>
                  <td className="px-4 py-3 font-medium">{s.customers?.display_name ?? s.customer_name ?? <span className="text-muted-foreground italic">Walk-in</span>}</td>
                  <td className="px-4 py-3 text-muted-foreground">—</td>
                  <td className="px-4 py-3 font-mono font-bold">{fmt(s.grand_total)}</td>
                  <td className="px-4 py-3"><span className="text-[10px] font-black uppercase tracking-widest border border-border px-1.5 py-0.5">{s.payment_mode}</span></td>
                  <td className="px-4 py-3">
                    <button onClick={() => setDeleteId(s.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Form Modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title={`New ${tab === 'SIMPLE' ? 'Simple' : 'Cash'} Sale`} size="lg">
        <div className="space-y-5 max-h-[80vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Date</label>
              <input type="date" value={saleDate} onChange={e => setSaleDate(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Payment Mode</label>
              <select value={paymentMode} onChange={e => setPaymentMode(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                {['CASH', 'UPI', 'CHEQUE', 'NEFT', 'OTHER'].map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Customer (optional)</label>
              <select value={customerId} onChange={e => setCustomerId(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Walk-in / Anonymous</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.display_name}</option>)}
              </select>
              {!showNewCustomer ? (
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
                  <button type="button" onClick={() => { setShowNewCustomer(false); setNewCustomerName(''); setNewCustomerPhone('') }}
                    className="px-2 py-1 text-xs border border-border font-bold rounded-none">
                    ✕
                  </button>
                </div>
              )}
            </div>
            {!customerId && (
              <div>
                <label className="block text-xs font-black uppercase tracking-widest mb-1">Walk-in Name</label>
                <input value={walkInName} onChange={e => setWalkInName(e.target.value)} placeholder="e.g. Ramesh Ji"
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
              </div>
            )}
          </div>

          {/* Line Items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-widest">Items</label>
              <button onClick={() => setLines(p => [...p, emptyLine()])} className="text-xs font-black uppercase tracking-widest text-primary hover:underline">
                <Plus className="inline h-3 w-3" /> Add Row
              </button>
            </div>
            <div className="border border-border overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    {['Product', 'Description', 'Qty', 'Unit', 'Rate', 'Disc%', 'Tax%', 'Total', ''].map(h => (
                      <th key={h} className="px-2 py-2 text-left font-black uppercase tracking-widest whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lines.map((line, i) => (
                    <tr key={i}>
                      <td className="px-1 py-1">
                        <select value={line.product_id} onChange={e => updateLine(i, 'product_id', e.target.value)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-28">
                          <option value="">—</option>
                          {products.map(p => <option key={p.id} value={p.id}>{p.name}{p.hsn_code ? ` [${p.hsn_code}]` : ""}</option>)}
                        </select>
                      </td>
                      <td className="px-1 py-1"><input value={line.description} onChange={e => updateLine(i, 'description', e.target.value)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-28" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" value={line.qty} onChange={e => updateLine(i, 'qty', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-16 tabular-nums" /></td>
                      <td className="px-1 py-1"><input value={line.unit} onChange={e => updateLine(i, 'unit', e.target.value)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-14" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" step="0.01" value={line.rate} onChange={e => updateLine(i, 'rate', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-20 tabular-nums" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" max="100" value={line.discount_pct} onChange={e => updateLine(i, 'discount_pct', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-14" /></td>
                      <td className="px-1 py-1"><input type="number" min="0" max="100" value={line.tax_rate} onChange={e => updateLine(i, 'tax_rate', +e.target.value || 0)} className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-14" /></td>
                      <td className="px-2 py-1 font-mono text-right tabular-nums whitespace-nowrap">{fmt(line.line_total)}</td>
                      <td className="px-1 py-1">
                        {lines.length > 1 && <button onClick={() => setLines(p => p.filter((_, j) => j !== i))} className="text-red-500 hover:text-red-700"><Trash2 className="h-3.5 w-3.5" /></button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals + Amount Received */}
          <div className="flex justify-end">
            <div className="space-y-1 text-sm w-72">
              <div className="flex justify-between text-muted-foreground"><span className="font-black uppercase tracking-widest text-xs">Subtotal</span><span className="font-mono">{fmt(subtotal)}</span></div>
              <div className="flex justify-between text-muted-foreground"><span className="font-black uppercase tracking-widest text-xs">Tax</span><span className="font-mono">{fmt(totalTax)}</span></div>
              <div className="flex justify-between border-t-2 border-foreground pt-2 text-lg font-black"><span className="uppercase tracking-widest">Grand Total</span><span className="font-mono tabular-nums">{fmt(grandTotal)}</span></div>
              <div className="flex items-center justify-between pt-2 gap-3">
                <span className="font-black uppercase tracking-widest text-xs whitespace-nowrap">Amount Received</span>
                <input type="number" min="0" step="0.01" value={amountReceived}
                  onChange={e => setAmountReceived(parseFloat(e.target.value) || '')}
                  placeholder={grandTotal.toFixed(2)}
                  className="border-2 border-border bg-background px-2 py-1 text-sm rounded-none focus:outline-none focus:border-primary w-32 tabular-nums font-mono text-right" />
              </div>
              {typeof amountReceived === 'number' && amountReceived > 0 && (
                <div className={`flex justify-between font-black text-sm ${changeDue >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  <span className="uppercase tracking-widest text-xs">{changeDue >= 0 ? 'Change Due' : 'Balance Due'}</span>
                  <span className="font-mono tabular-nums">{fmt(Math.abs(changeDue))}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">
              {saving ? 'Saving…' : 'Save Sale'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Sale" message="Delete this sale record permanently?" confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
