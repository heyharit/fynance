import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Eye, Plus, Search, RotateCcw, CheckCircle2, Trash2, XCircle } from 'lucide-react'

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
type Vendor = { id: string; display_name: string }
type Product = { id: string; name: string; selling_price: number; hsn_code?: string }

type LineItem = {
  product_id: string
  description: string
  qty: number
  unit_price: number
  tax_pct: number
  amount: number
}

type DebitNote = {
  id: string
  debit_note_number: string
  debit_note_date: string
  status: string
  grand_total: number
  reason: string | null
  vendors: { display_name: string } | null
}

const STATUS_STYLES: Record<string, string> = {
  DRAFT:  'border-l-4 border-gray-500 text-gray-700 bg-gray-50 dark:bg-gray-900/30',
  POSTED: 'border-l-4 border-green-500 text-green-700 bg-green-50 dark:bg-green-900/30',
  VOID:   'border-l-4 border-red-500 text-red-700 bg-red-50 dark:bg-red-900/30',
}

const todayStr = () => new Date().toISOString().split('T')[0]

function calcAmount(qty: number, price: number, tax: number) {
  const sub = qty * price
  return sub + sub * (tax / 100)
}

const emptyLine = (): LineItem => ({
  product_id: '',
  description: '',
  qty: 1,
  unit_price: 0,
  tax_pct: 0,
  amount: 0,
})

// â”€â”€â”€ Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export function DebitNotes() {
  const { currentOrg } = useOrganization()

  const [notes, setNotes] = useState<DebitNote[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [viewId, setViewId] = useState<string|null>(null)
  const [viewLines, setViewLines] = useState<any[]>([])
  const [viewLoading, setViewLoading] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving]     = useState(false)
  const [Vendors, setVendors] = useState<Vendor[]>([])
  const [products, setProducts]   = useState<Product[]>([])

  const [noteNumber, setNoteNumber] = useState('')
  const [VendorId, setVendorId] = useState('')

  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [newVendorPhone, setNewVendorPhone] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)

  const [noteDate, setNoteDate]     = useState(todayStr())
  const [reason, setReason]         = useState('')
  const [lines, setLines]           = useState<LineItem[]>([emptyLine()])

  // â”€â”€ Fetch â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const fetchNotes = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('debit_notes')
      .select('*, vendors(display_name)')
      .eq('organization_id', currentOrg.id)
      .order('created_at', { ascending: false })
    if (error) { toast('Failed to load Debit notes', 'error'); setLoading(false); return }
    if (data) setNotes(data as DebitNote[])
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
  }

  useEffect(() => {
    if (currentOrg) { fetchNotes(); fetchDropdowns() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentOrg])

  // â”€â”€ Form helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openForm = () => {
    const count = notes.length + 1
    setNoteNumber('DN-' + String(count).padStart(3, '0'))
    setVendorId('')
    setNoteDate(todayStr())
    setReason('')
    setLines([emptyLine()])
    setShowForm(true)
  }

  const updateLine = (i: number, field: keyof LineItem, value: string | number) => {
    setLines(prev => {
      const next = [...prev]
      const line = { ...next[i], [field]: value }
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

  const subtotal  = lines.reduce((s, l) => s + l.qty * l.unit_price, 0)
  const taxTotal  = lines.reduce((s, l) => s + l.qty * l.unit_price * (l.tax_pct / 100), 0)
  const grandTotal = subtotal + taxTotal

  // â”€â”€ Save â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleSave = async (status: 'DRAFT' | 'POSTED' = 'DRAFT') => {
    if (!currentOrg) return
    if (!noteNumber.trim()) { toast('Note number is required', 'error'); return }
    if (!VendorId)        { toast('Please select a Vendor', 'error'); return }
    if (grandTotal <= 0)    { toast('Amount must be greater than zero', 'error'); return }

    setSaving(true)
    const { data: dnote, error } = await supabase
      .from('debit_notes')
      .insert({
        organization_id: currentOrg.id,
        debit_note_number: noteNumber.trim(),
        vendor_id:     VendorId,
        debit_note_date: noteDate,
        reason:          reason.trim() || null,
        status,
        subtotal,
        tax_total: taxTotal,
        grand_total: grandTotal,
      })
      .select()
      .single()

    if (error || !dnote) {
      toast(error?.message ?? 'Failed to create Debit note', 'error')
      setSaving(false)
      return
    }

    const lineRows = lines.filter(l => l.qty > 0).map(l => ({
      debit_note_id: (dnote as { id: string }).id,
      product_id:     l.product_id || null,
      description:    l.description,
      quantity:       l.qty,
      unit_price:     l.unit_price,
      tax_rate:       l.tax_pct,
      tax_amount:     l.qty * l.unit_price * (l.tax_pct / 100),
      line_total:     l.amount,
    }))

    if (lineRows.length > 0) {
      const { error: lineErr } = await supabase.from('debit_note_lines').insert(lineRows)
      if (lineErr) toast('Note saved but lines failed: ' + lineErr.message, 'warning')
    }

    toast(`Debit note ${status === 'POSTED' ? 'posted' : 'saved'}!`, 'success')
    setShowForm(false)
    fetchNotes()
    setSaving(false)
  }

  const openDetail = async (id: string) => {
    setViewId(id); setViewLoading(true)
    const { data } = await supabase.from('debit_note_lines').select('*, products(name, hsn_code)').eq('debit_note_id', id)
    setViewLines(data || []); setViewLoading(false)
  }
  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('debit_notes').delete().eq('id', deleteId)
    if (error) toast('Failed to delete note: ' + error.message, 'error')
    else { toast('Debit note deleted', 'success'); fetchNotes() }
    setDeleteId(null)
    setDeleting(false)
  }

  const filtered = useMemo(() => {
    if (!search.trim()) return notes
    const q = search.toLowerCase()
    return notes.filter(n =>
      n.debit_note_number.toLowerCase().includes(q) ||
      (n.vendors?.display_name ?? '').toLowerCase().includes(q)
    )
  }, [notes, search])

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Debit notes</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">
            {notes.length} notes recorded
          </p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> New Debit note
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Notes',  value: String(notes.length), icon: RotateCcw, color: 'border-t-primary' },
          { label: 'Draft',        value: String(notes.filter(n => n.status === 'DRAFT').length), icon: RotateCcw, color: 'border-t-gray-500' },
          { label: 'Posted',       value: String(notes.filter(n => n.status === 'POSTED').length), icon: CheckCircle2, color: 'border-t-green-500' },
          { label: 'Void',         value: String(notes.filter(n => n.status === 'VOID').length), icon: XCircle, color: 'border-t-red-500' },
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

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes..."
            className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-border rounded-none p-16 text-center space-y-4">
          <RotateCcw className="h-12 w-12 text-muted-foreground/40 mx-auto" />
          <div>
            <p className="font-black text-lg">No Debit notes</p>
            <p className="text-muted-foreground text-sm mt-1">Issue Debit notes for purchase returns.</p>
          </div>
        </div>
      ) : (
        <div className="border border-border rounded-none overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {['Note #', 'Date', 'Vendor', 'Status', 'Grand Total', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(o => (
                <tr key={o.id} className="hover:bg-muted/40 transition-colors">
                  <td className="px-4 py-3 font-mono font-bold">{o.debit_note_number}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{o.debit_note_date}</td>
                  <td className="px-4 py-3 font-medium">
                    {o.vendors?.display_name ?? <span className="text-muted-foreground italic">Unknown</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block border text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-none ${STATUS_STYLES[o.status] ?? STATUS_STYLES.DRAFT}`}>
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
          </table>
        </div>
      )}

      {/* Form Modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="New Debit note" size="lg">
        <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Note Number *</label>
              <input value={noteNumber} onChange={e => setNoteNumber(e.target.value)}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Date *</label>
              <input type="date" value={noteDate} onChange={e => setNoteDate(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Reason</label>
              <input value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Goods returned"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-widest">Items</label>
              <button onClick={addLine} className="text-xs font-black uppercase tracking-widest text-primary hover:underline">
                <Plus className="inline h-3 w-3" /> Add Row
              </button>
            </div>
            <div className="border border-border rounded-none overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    {['Product', 'Description', 'Qty', 'Unit Price', 'Tax %', 'Amount', ''].map(h => (
                      <th key={h} className="px-2 py-2 text-left font-black uppercase tracking-widest">{h}</th>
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
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-28" />
                      </td>
                      <td className="px-1 py-1">
                        <input type="number" min="0" value={line.qty} onChange={e => updateLine(i, 'qty', parseFloat(e.target.value) || 0)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-16 tabular-nums" />
                      </td>
                      <td className="px-1 py-1">
                        <input type="number" min="0" step="0.01" value={line.unit_price} onChange={e => updateLine(i, 'unit_price', parseFloat(e.target.value) || 0)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-20 tabular-nums" />
                      </td>
                      <td className="px-1 py-1">
                        <input type="number" min="0" max="100" step="0.1" value={line.tax_pct} onChange={e => updateLine(i, 'tax_pct', parseFloat(e.target.value) || 0)}
                          className="border border-border bg-background px-1 py-1 rounded-none text-xs focus:outline-none w-16 tabular-nums" />
                      </td>
                      <td className="px-2 py-1 font-mono tabular-nums text-right">{line.amount.toFixed(2)}</td>
                      <td className="px-1 py-1">
                        {lines.length > 1 && (
                          <button onClick={() => removeLine(i)} className="text-red-500 hover:text-red-700">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="mt-3 flex flex-col items-end gap-1 text-sm text-muted-foreground">
              <div className="flex gap-8"><span className="font-black uppercase tracking-widest text-xs w-24 text-right">Subtotal</span><span className="font-mono w-32 text-right">{fmt(subtotal)}</span></div>
              <div className="flex gap-8"><span className="font-black uppercase tracking-widest text-xs w-24 text-right">Tax</span><span className="font-mono w-32 text-right">{fmt(taxTotal)}</span></div>
              <div className="flex gap-8 border-t border-border pt-1 text-foreground"><span className="font-black uppercase tracking-widest text-xs w-24 text-right">Grand Total</span><span className="font-mono font-black w-32 text-right">{fmt(grandTotal)}</span></div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
            <Button onClick={() => handleSave('DRAFT')} disabled={saving} variant="outline" className="rounded-none font-black uppercase tracking-widest px-6">Save Draft</Button>
            <Button onClick={() => handleSave('POSTED')} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">Post Note</Button>
          </div>
        </div>
      </Modal>

      
      {viewId && (() => {
        const rec = notes.find((x: any) => x.id === viewId)
        if (!rec) return null
        return (
          <Modal open={!!viewId} onClose={() => { setViewId(null); setViewLines([]) }} title={`Detail: ${(rec as any).debit_note_number}`} size="lg">
            <div className="space-y-4 p-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Vendor</p><p className="font-bold mt-1">{String((rec as any).vendors?.display_name ?? '—')}</p></div>
                <div><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Date</p><p className="font-bold mt-1">{String((rec as any).debit_note_date ?? '—')}</p></div>
                <div><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Against Bill</p><p className="font-bold mt-1">{String((rec as any).bill_id ?? '—')}</p></div>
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

      <ConfirmDialog open={!!deleteId} title="Delete Debit note" message="Are you sure? This cannot be undone." confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}

