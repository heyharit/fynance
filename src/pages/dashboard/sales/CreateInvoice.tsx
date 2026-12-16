import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Combobox } from '@/components/ui/Combobox'
import { triggerInvoiceGenerated } from '@/lib/whatsapp'
import { Plus, Trash2, ScanBarcode, X } from 'lucide-react'

type Customer = { id: string, display_name: string }
type Product = { id: string, name: string, selling_price: number, barcode: string, tax_rate_id?: string, hsn_code?: string }
type TaxRate = { id: string, name: string, rate: number }

type InvoiceLine = {
  id: string
  product_id: string
  description: string
  quantity: number
  unit_price: number
  discount_amount: number
  tax_rate_id: string
}

export function CreateInvoice() {
  const navigate = useNavigate()
  const { currentOrg } = useOrganization()
  
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [taxRates, setTaxRates] = useState<TaxRate[]>([])

  const [customerId, setCustomerId] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0])
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0])
  const [lines, setLines] = useState<InvoiceLine[]>([])
  const [saving, setSaving] = useState(false)
  const [scannerActive, setScannerActive] = useState(true)
  const [error, setError] = useState('')


  // Sales Order import
  const [salesOrders, setSalesOrders] = useState<{id:string, order_number:string, customer_id:string, customers:{display_name:string}|null, grand_total:number}[]>([])
  const [importOrderId, setImportOrderId] = useState('')
  const [importLoading, setImportLoading] = useState(false)
  // Quick-add customer
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustName, setNewCustName] = useState('')
  const [newCustPhone, setNewCustPhone] = useState('')
  const [newCustEmail, setNewCustEmail] = useState('')
  const [savingCust, setSavingCust] = useState(false)

  // Quick-add product
  const [showNewProduct, setShowNewProduct] = useState(false)
  const [newProdName, setNewProdName] = useState('')
  const [newProdPrice, setNewProdPrice] = useState('')
  const [savingProd, setSavingProd] = useState(false)

  const gridRef = useRef<HTMLTableElement>(null)
  
  // Hardware scanner buffer
  const barcodeBuffer = useRef<string>('')
  const lastKeyTime = useRef<number>(Date.now())

  useEffect(() => {
    if (!currentOrg) return
    Promise.all([
      supabase.from('customers').select('id, display_name').eq('organization_id', currentOrg.id),
      supabase.from('products').select('id, name, selling_price, barcode, tax_rate_id, hsn_code').eq('organization_id', currentOrg.id),
      supabase.from('tax_rates').select('*').eq('organization_id', currentOrg.id)
    ]).then(([c, p, t]) => {
      if (c.data) setCustomers(c.data)
      if (p.data) setProducts(p.data)
      if (t.data) setTaxRates(t.data)
      if (lines.length === 0) addLine()
      supabase.from('sales_orders').select('id, order_number, customer_id, grand_total, customers(display_name)').eq('organization_id', currentOrg.id).eq('status', 'OPEN').order('order_number').then(({ data }) => { if (data) setSalesOrders(data as any) })
    })
  }, [currentOrg])

  // --- HARDWARE BARCODE SCANNER LISTENER ---
  useEffect(() => {
    if (!scannerActive) return

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input field (unless it's wildly fast)
      const target = e.target as HTMLElement
      const isInput = target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA'

      // We still capture if it's an input, but only if it's wildly fast (scanner). 
      // If the user types manually in an input, it's slow, so the buffer resets.
      
      const currentTime = Date.now()
      if (currentTime - lastKeyTime.current > 50) {
        barcodeBuffer.current = '' // Human typing detected, reset buffer
      }

      if (e.key === 'Enter' && barcodeBuffer.current.length >= 3) {
        // We have a scanner input!
        if (isInput) {
          // Blur the input so we don't accidentally submit a form or drop down
          target.blur()
        }
        e.preventDefault()
        const scannedCode = barcodeBuffer.current
        barcodeBuffer.current = ''
        
        handleBarcodeScan(scannedCode)
        return
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        barcodeBuffer.current += e.key
      }

      lastKeyTime.current = currentTime
    }

    window.addEventListener('keydown', handleGlobalKeyDown, { capture: true })
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, { capture: true })
  }, [scannerActive, products, lines])

  const handleBarcodeScan = (scannedCode: string) => {
    setError('')
    const product = products.find(p => p.barcode?.toUpperCase() === scannedCode.toUpperCase())
    if (!product) {
      setError(`Scanner Error: Barcode not found in catalog (${scannedCode})`)
      return
    }

    // Check if product is already in the last empty line, or add it
    setLines(prev => {
      const newLines = [...prev]
      // Check if product exists in invoice
      const existingLineIndex = newLines.findIndex(l => l.product_id === product.id)
      
      if (existingLineIndex >= 0) {
        // Increment quantity
        newLines[existingLineIndex].quantity += 1
      } else {
        // Find an empty line
        const emptyLineIndex = newLines.findIndex(l => !l.product_id)
        if (emptyLineIndex >= 0) {
          newLines[emptyLineIndex] = {
            ...newLines[emptyLineIndex],
            product_id: product.id,
            unit_price: product.selling_price
          }
        } else {
          // Add new line
          newLines.push({
            id: crypto.randomUUID(),
            product_id: product.id,
            description: '',
            quantity: 1,
            unit_price: product.selling_price,
            discount_amount: 0,
            tax_rate_id: ''
          })
        }
      }
      return newLines
    })
  }

  // Mouseless Save
  useEffect(() => {
    const handleSaveShortcut = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault()
        handleSave()
      }
    }
    window.addEventListener('keydown', handleSaveShortcut)
    return () => window.removeEventListener('keydown', handleSaveShortcut)
  }, [lines, customerId])

  const addLine = () => {
    setLines([...lines, { id: crypto.randomUUID(), product_id: '', description: '', quantity: 1, unit_price: 0, discount_amount: 0, tax_rate_id: '' }])
  }

  const updateLine = (id: string, field: keyof InvoiceLine, value: any) => {
    setLines(lines.map(l => {
      if (l.id !== id) return l
      const updated = { ...l, [field]: value }
      if (field === 'product_id') {
        const prod = products.find(p => p.id === value)
        if (prod) {
          updated.unit_price = prod.selling_price
          if (prod.tax_rate_id) updated.tax_rate_id = prod.tax_rate_id
        }
      }
      return updated
    }))
  }

  const removeLine = (id: string) => setLines(lines.filter(l => l.id !== id))

  const handleGridKeyDown = (e: React.KeyboardEvent, lineIndex: number) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      // Move to next line's product select
      if (lineIndex === lines.length - 1) {
        addLine()
        setTimeout(() => {
          const selects = gridRef.current?.querySelectorAll('[data-field="product"]')
          if (selects && selects.length > lineIndex + 1) {
            (selects[lineIndex + 1] as HTMLElement).focus()
          }
        }, 50)
      } else {
        const selects = gridRef.current?.querySelectorAll('[data-field="product"]')
        if (selects && selects.length > lineIndex + 1) {
          (selects[lineIndex + 1] as HTMLElement).focus()
        }
      }
    }
  }

  const handleImportOrder = async (orderId: string) => {
    if (!orderId) return
    setImportLoading(true)
    const [orderRes, linesRes] = await Promise.all([
      supabase.from('sales_orders').select('*, customers(display_name)').eq('id', orderId).single(),
      supabase.from('sales_order_lines').select('*, products(name, selling_price, hsn_code, tax_rate_id)').eq('sales_order_id', orderId),
    ])
    if (orderRes.data) {
      setCustomerId(orderRes.data.customer_id || '')
      if (linesRes.data && linesRes.data.length > 0) {
        setLines(linesRes.data.map((l: any) => ({
          id: crypto.randomUUID(),
          product_id: l.product_id || '',
          description: l.description || '',
          quantity: Number(l.qty || l.quantity || 1),
          unit_price: Number(l.unit_price || l.products?.selling_price || 0),
          discount_amount: 0,
          tax_rate_id: l.products?.tax_rate_id || '',
        })))
      }
    }
    setImportLoading(false)
    setImportOrderId(orderId)
  }

  const handleAddCustomer = async () => {
    if (!currentOrg || !newCustName.trim()) return
    setSavingCust(true)
    const { data, error } = await supabase.from('customers')
      .insert({ organization_id: currentOrg.id, display_name: newCustName.trim(), phone: newCustPhone.trim() || null, email: newCustEmail.trim() || null })
      .select('id, display_name').single()
    if (error) { setError('Failed to add customer: ' + error.message) }
    else {
      setCustomers(prev => [...prev, data])
      setCustomerId(data.id)
      setNewCustName(''); setNewCustPhone(''); setNewCustEmail('')
      setShowNewCustomer(false)
    }
    setSavingCust(false)
  }

  const handleAddProduct = async () => {
    if (!currentOrg || !newProdName.trim()) return
    setSavingProd(true)
    const { data, error } = await supabase.from('products')
      .insert({ organization_id: currentOrg.id, name: newProdName.trim(), selling_price: parseFloat(newProdPrice) || 0 })
      .select('id, name, selling_price, barcode, tax_rate_id').single()
    if (error) { setError('Failed to add product: ' + error.message) }
    else {
      setProducts(prev => [...prev, data])
      setNewProdName(''); setNewProdPrice('')
      setShowNewProduct(false)
    }
    setSavingProd(false)
  }

  const handleSave = async () => {
    setError('')
    if (lines.length === 0 || !lines[0].product_id) {
      setError("Please add at least one product to the invoice.")
      return
    }
    if (!customerId) {
      setError("Please select a customer before saving.")
      return
    }
    
    setSaving(true)
    
    const invoiceData = {
      customer_id: customerId,
      invoice_date: invoiceDate,
      due_date: dueDate,
      items: lines.filter(l => l.product_id).map(l => ({
        product_id: l.product_id,
        quantity: l.quantity,
        unit_price: l.unit_price,
        discount_amount: l.discount_amount,
        tax_rate_id: l.tax_rate_id || null
      }))
    }

    const { data: newInvoiceId, error } = await supabase.rpc('create_invoice_advanced', {
      p_org_id: currentOrg!.id,
      p_invoice_data: invoiceData
    })

    if (error) {
      setError(error.message)
    } else {
      // Fire WhatsApp notification asynchronously so UI doesn't hang
      if (newInvoiceId) {
        triggerInvoiceGenerated(newInvoiceId as string, currentOrg!.id).catch(console.error)
      }
      navigate('/app/sales/invoices')
    }
    setSaving(false)
  }

  const subtotal = lines.reduce((sum, l) => sum + (l.quantity * l.unit_price) - l.discount_amount, 0)
  const taxTotal = lines.reduce((sum, l) => {
    if (!l.tax_rate_id) return sum
    const tax = taxRates.find(t => t.id === l.tax_rate_id)
    if (!tax) return sum
    const lineTotal = (l.quantity * l.unit_price) - l.discount_amount
    return sum + (lineTotal * (tax.rate / 100))
  }, 0)
  const grandTotal = subtotal + taxTotal

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-black tracking-tighter uppercase">Point of Sale</h2>
          <p className="text-muted-foreground mt-1">Scanner active. Scan barcodes to instantly add items.</p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setScannerActive(!scannerActive)}
            type="button"
            className="flex items-center gap-2 text-sm font-bold text-muted-foreground uppercase tracking-widest bg-muted/30 px-4 py-2 hover:bg-muted/50 transition-colors"
          >
            <ScanBarcode className={scannerActive ? "text-primary animate-pulse h-5 w-5" : "text-muted-foreground h-5 w-5"} />
            {scannerActive ? 'Scanner Ready' : 'Scanner Paused'}
          </button>
          <Button onClick={handleSave} disabled={saving} className="font-bold tracking-widest uppercase rounded-none border border-border">
            {saving ? 'Processing...' : 'Post Invoice (Ctrl+S)'}
          </Button>
        </div>
      </div>

      <Card className="rounded-none border-border">
        {error && (
          <div className="flex items-center gap-3 p-4 bg-destructive/10 border-b border-destructive/50 text-destructive font-medium text-sm">
            <p>{error}</p>
          </div>
        )}
        <CardContent className="p-6">
          {/* ── Import from Sales Order ──────────────────────────────── */}
          {salesOrders.length > 0 && (
            <div className="mb-4 p-3 border border-primary/30 bg-primary/5 rounded-none">
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 mb-2">
                📋 Import from Sales Order
                <span className="text-muted-foreground/50 font-normal normal-case tracking-normal text-xs">(auto-fills customer &amp; line items)</span>
              </label>
              <div className="flex gap-2 flex-wrap">
                <select value={importOrderId} onChange={e => handleImportOrder(e.target.value)}
                  className="flex-1 min-w-[200px] border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                  <option value="">Select a Sales Order...</option>
                  {salesOrders.map(o => (
                    <option key={o.id} value={o.id}>{o.order_number} — {(o as any).customers?.display_name || 'Unknown'}</option>
                  ))}
                </select>
                {importLoading && <span className="text-xs text-muted-foreground self-center px-2">Loading...</span>}
                {importOrderId && (
                  <button type="button" onClick={() => { setImportOrderId(''); setLines([]) }}
                    className="px-3 py-2 text-xs border border-border font-bold rounded-none hover:bg-muted/50 whitespace-nowrap">✕ Clear</button>
                )}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Customer</label>
              <Combobox 
                options={customers.map(c => ({ value: c.id, label: c.display_name }))}
                value={customerId}
                onChange={setCustomerId}
                placeholder="Search customers..."
              />
              {!showNewCustomer ? (
                <button type="button" onClick={() => setShowNewCustomer(true)}
                  className="text-xs text-primary font-bold hover:underline flex items-center gap-1 mt-1">
                  <Plus className="h-3 w-3" /> Add new customer
                </button>
              ) : (
                <div className="mt-2 p-3 border border-primary bg-primary/5 rounded-none space-y-2">
                  <p className="text-xs font-black uppercase tracking-widest text-primary">New Customer</p>
                  <input autoFocus value={newCustName} onChange={e => setNewCustName(e.target.value)}
                    placeholder="Name *" className="w-full border border-border bg-background px-2 py-1.5 text-sm rounded-none focus:outline-none focus:border-primary" />
                  <div className="grid grid-cols-2 gap-2">
                    <input value={newCustPhone} onChange={e => setNewCustPhone(e.target.value)}
                      placeholder="Phone" className="w-full border border-border bg-background px-2 py-1.5 text-sm rounded-none focus:outline-none focus:border-primary" />
                    <input value={newCustEmail} onChange={e => setNewCustEmail(e.target.value)}
                      placeholder="Email" className="w-full border border-border bg-background px-2 py-1.5 text-sm rounded-none focus:outline-none focus:border-primary" />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={handleAddCustomer} disabled={savingCust || !newCustName.trim()}
                      className="px-3 py-1 text-xs bg-primary text-white font-bold rounded-none disabled:opacity-50">
                      {savingCust ? '...' : 'Save'}
                    </button>
                    <button type="button" onClick={() => { setShowNewCustomer(false); setNewCustName(''); setNewCustPhone(''); setNewCustEmail('') }}
                      className="px-2 py-1 text-xs border border-border font-bold rounded-none flex items-center gap-1">
                      <X className="h-3 w-3" /> Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Invoice Date</label>
              <Input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} className="h-12" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Due Date</label>
              <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="h-12" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm" ref={gridRef}>
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="text-left font-bold uppercase tracking-widest pb-3 w-1/4">Product / SKU</th>
                  <th className="text-left font-bold uppercase tracking-widest pb-3 w-24">Qty</th>
                  <th className="text-left font-bold uppercase tracking-widest pb-3 w-32">Rate</th>
                  <th className="text-left font-bold uppercase tracking-widest pb-3 w-32">Discount</th>
                  <th className="text-left font-bold uppercase tracking-widest pb-3 w-40">Tax</th>
                  <th className="text-right font-bold uppercase tracking-widest pb-3">Amount</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={line.id} className="border-b border-border/50 group hover:bg-muted/10 transition-colors">
                    <td className="py-2 pr-2">
                      <Combobox
                        data-field="product"
                        className="group-hover:border-border transition-all"
                        options={products.map(p => ({ value: p.id, label: p.hsn_code ? `${p.name} [${p.hsn_code}]` : p.name }))}
                        value={line.product_id}
                        onChange={val => updateLine(line.id, 'product_id', val)}
                        onKeyDown={e => handleGridKeyDown(e, idx)}
                        placeholder="Search items..."
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input 
                        type="number"
                        data-field="qty"
                        className="h-12 bg-transparent border-transparent group-hover:border-border"
                        value={line.quantity || ''}
                        onChange={e => updateLine(line.id, 'quantity', parseFloat(e.target.value) || 0)}
                        onKeyDown={e => handleGridKeyDown(e, idx)}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input 
                        type="number"
                        data-field="rate"
                        className="h-12 bg-transparent border-transparent group-hover:border-border"
                        value={line.unit_price || ''}
                        onChange={e => updateLine(line.id, 'unit_price', parseFloat(e.target.value) || 0)}
                        onKeyDown={e => handleGridKeyDown(e, idx)}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input 
                        type="number"
                        data-field="discount"
                        placeholder="0.00"
                        className="h-12 bg-transparent border-transparent group-hover:border-border text-emerald-500 font-bold"
                        value={line.discount_amount || ''}
                        onChange={e => updateLine(line.id, 'discount_amount', parseFloat(e.target.value) || 0)}
                        onKeyDown={e => handleGridKeyDown(e, idx)}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Combobox
                        data-field="tax"
                        className="group-hover:border-border transition-all"
                        options={[{value: '', label: 'No Tax'}, ...taxRates.map(t => ({ value: t.id, label: `${t.name} (${t.rate}%)` }))]}
                        value={line.tax_rate_id}
                        onChange={val => updateLine(line.id, 'tax_rate_id', val)}
                        onKeyDown={e => handleGridKeyDown(e, idx)}
                        placeholder="Tax..."
                      />
                    </td>
                    <td className="py-2 text-right font-mono font-bold text-lg">
                      {currentOrg?.currency} {(((line.quantity * line.unit_price) - line.discount_amount)).toFixed(2)}
                    </td>
                    <td className="py-2 text-right">
                      <button onClick={() => removeLine(line.id)} className="text-muted-foreground hover:text-destructive p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-start gap-3">
            <Button variant="outline" onClick={addLine} className="border-border rounded-none text-muted-foreground hover:text-foreground">
              <Plus className="h-4 w-4 mr-2" /> Add Line
            </Button>
            {!showNewProduct ? (
              <button type="button" onClick={() => setShowNewProduct(true)}
                className="text-xs text-primary font-bold hover:underline flex items-center gap-1 h-10 px-3 border border-primary/30 rounded-none">
                <Plus className="h-3 w-3" /> Add new product to catalog
              </button>
            ) : (
              <div className="flex-1 min-w-[300px] p-3 border border-primary bg-primary/5 rounded-none">
                <p className="text-xs font-black uppercase tracking-widest text-primary mb-2">New Product</p>
                <div className="flex gap-2 flex-wrap">
                  <input autoFocus value={newProdName} onChange={e => setNewProdName(e.target.value)}
                    placeholder="Product name *" className="flex-1 min-w-[160px] border border-border bg-background px-2 py-1.5 text-sm rounded-none focus:outline-none focus:border-primary" />
                  <input value={newProdPrice} onChange={e => setNewProdPrice(e.target.value)} type="number" min="0"
                    placeholder="Price" className="w-28 border border-border bg-background px-2 py-1.5 text-sm rounded-none focus:outline-none focus:border-primary" />
                  <button type="button" onClick={handleAddProduct} disabled={savingProd || !newProdName.trim()}
                    className="px-3 py-1.5 text-xs bg-primary text-white font-bold rounded-none disabled:opacity-50">
                    {savingProd ? '...' : 'Save'}
                  </button>
                  <button type="button" onClick={() => { setShowNewProduct(false); setNewProdName(''); setNewProdPrice('') }}
                    className="px-2 py-1.5 text-xs border border-border font-bold rounded-none">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end mt-8 border-t border-border pt-6">
            <div className="w-72 space-y-3">
              <div className="flex justify-between text-muted-foreground font-bold uppercase tracking-widest text-xs">
                <span>Subtotal</span>
                <span className="font-mono text-sm">{currentOrg?.currency} {subtotal.toFixed(2)}</span>
              </div>
              {taxTotal > 0 && (
                <div className="flex justify-between text-muted-foreground font-bold uppercase tracking-widest text-xs">
                  <span>Tax Total</span>
                  <span className="font-mono text-sm">{currentOrg?.currency} {taxTotal.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-2xl font-black pt-2 border-t border-border">
                <span className="uppercase tracking-widest">Total</span>
                <span className="font-mono">{currentOrg?.currency} {grandTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
