import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Combobox } from '@/components/ui/Combobox'
import { Plus, Trash2 } from 'lucide-react'

type Vendor = { id: string, display_name: string }
type Product = { id: string; name: string; selling_price: number; hsn_code?: string; tax_rate_id?: string }
type TaxRate = { id: string, name: string, rate: number }

type BillLine = {
  id: string
  product_id: string
  quantity: number
  unit_price: number
  discount_amount: number
  tax_rate_id: string
}

export function CreateBill() {
  const navigate = useNavigate()
  const { currentOrg } = useOrganization()
  
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [taxRates, setTaxRates] = useState<TaxRate[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [vendorId, setVendorId] = useState('')
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0])
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0])
  const [lines, setLines] = useState<BillLine[]>([])
  const [error, setError] = useState('')

  const gridRef = useRef<HTMLTableElement>(null)

  useEffect(() => {
    if (currentOrg) {
      Promise.all([
        supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id),
        supabase.from('products').select('id, name, selling_price, tax_rate_id').eq('organization_id', currentOrg.id),
        supabase.from('tax_rates').select('id, name, rate').eq('organization_id', currentOrg.id)
      ]).then(([v, p, t]) => {
        if (v.data) setVendors(v.data)
        if (p.data) setProducts(p.data)
        if (t.data) setTaxRates(t.data)
        if (lines.length === 0) addLine()
        setLoading(false)
      })
    }
  }, [currentOrg])

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        handleSave()
      }
    }
    document.addEventListener('keydown', handleGlobalKeyDown)
    return () => document.removeEventListener('keydown', handleGlobalKeyDown)
  }, [vendorId, lines])

  const addLine = () => {
    setLines([...lines, { id: crypto.randomUUID(), product_id: '', quantity: 1, unit_price: 0, discount_amount: 0, tax_rate_id: '' }])
  }

  const updateLine = (id: string, field: keyof BillLine, value: any) => {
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

  const handleGridKeyDown = (e: React.KeyboardEvent, lineIndex: number, fieldName: string) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (lineIndex === lines.length - 1) {
        addLine()
        setTimeout(() => {
          const nextRow = gridRef.current?.querySelectorAll('tr')[lineIndex + 2]
          const firstInput = nextRow?.querySelector('[data-field]') as HTMLElement
          firstInput?.focus()
        }, 50)
      } else {
        const nextRow = gridRef.current?.querySelectorAll('tr')[lineIndex + 2]
        const input = nextRow?.querySelector(`[data-field="${fieldName}"]`) as HTMLElement
        input?.focus()
      }
    }
  }

  const subtotal = lines.reduce((sum, l) => sum + (l.quantity * l.unit_price) - l.discount_amount, 0)
  
  const taxTotal = lines.reduce((sum, l) => {
    const taxableAmount = (l.quantity * l.unit_price) - l.discount_amount
    const taxObj = taxRates.find(t => t.id === l.tax_rate_id)
    const rate = taxObj ? taxObj.rate : 0
    return sum + (taxableAmount * (rate / 100))
  }, 0)

  const grandTotal = subtotal + taxTotal

  const handleSave = async () => {
    setError('')
    if (!vendorId) {
      setError("Please select a vendor before saving.")
      return
    }
    if (lines.length === 0 || !lines[0].product_id) {
      setError("Please add at least one product to the bill.")
      return
    }
    
    setSaving(true)
    
    const billData = {
      vendor_id: vendorId,
      bill_date: billDate,
      due_date: dueDate,
      items: lines.filter(l => l.product_id).map(l => ({
        product_id: l.product_id,
        quantity: l.quantity,
        unit_price: l.unit_price,
        discount_amount: l.discount_amount,
        tax_rate_id: l.tax_rate_id || null
      }))
    }

    const { error } = await supabase.rpc('create_bill_advanced', { 
      p_org_id: currentOrg!.id,
      p_bill_data: billData 
    })

    if (error) {
      setError(error.message)
    } else {
      navigate('/app/purchases/bills')
    }
    setSaving(false)
  }

  if (loading) return <div>Loading...</div>

  return (
    <div className="space-y-6 max-w-6xl animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-black tracking-tight ">Create Bill</h2>
          <p className="text-muted-foreground mt-1">Advanced mouseless data entry mode.</p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="font-bold rounded-xl shadow-[0_0_20px_rgba(139,92,246,0.4)]">
          {saving ? 'Saving...' : 'Save & Post (Ctrl+S)'}
        </Button>
      </div>

      <Card className="rounded-none border-border">
        {error && (
          <div className="flex items-center gap-3 p-4 bg-destructive/10 border-b border-destructive/50 text-destructive font-medium text-sm">
            <p>{error}</p>
          </div>
        )}
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Vendor</label>
              <Combobox
                options={vendors.map(v => ({ value: v.id, label: v.display_name }))}
                value={vendorId}
                onChange={setVendorId}
                placeholder="Search vendors..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Bill Date</label>
              <Input type="date" value={billDate} onChange={e => setBillDate(e.target.value)} className="h-12" />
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
                  <th className="text-left font-semibold pb-3 w-1/4">Product/Service</th>
                  <th className="text-left font-semibold pb-3 w-24">Qty</th>
                  <th className="text-left font-semibold pb-3 w-32">Rate</th>
                  <th className="text-left font-semibold pb-3 w-32">Discount</th>
                  <th className="text-left font-semibold pb-3 w-40">Tax</th>
                  <th className="text-right font-semibold pb-3">Amount</th>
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
                        options={products.map(p => ({ value: p.id, label: p.name }))}
                        value={line.product_id}
                        onChange={val => updateLine(line.id, 'product_id', val)}
                        onKeyDown={e => handleGridKeyDown(e, idx, 'product')}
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
                        onKeyDown={e => handleGridKeyDown(e, idx, 'qty')}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input 
                        type="number"
                        data-field="rate"
                        className="h-12 bg-transparent border-transparent group-hover:border-border"
                        value={line.unit_price || ''}
                        onChange={e => updateLine(line.id, 'unit_price', parseFloat(e.target.value) || 0)}
                        onKeyDown={e => handleGridKeyDown(e, idx, 'rate')}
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
                        onKeyDown={e => handleGridKeyDown(e, idx, 'discount')}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Combobox
                        data-field="tax"
                        className="group-hover:border-border transition-all"
                        options={[{value: '', label: 'No Tax'}, ...taxRates.map(t => ({ value: t.id, label: `${t.name} (${t.rate}%)` }))]}
                        value={line.tax_rate_id}
                        onChange={val => updateLine(line.id, 'tax_rate_id', val)}
                        onKeyDown={e => handleGridKeyDown(e, idx, 'tax')}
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

          <div className="mt-4">
            <Button variant="outline" onClick={addLine} className="border-border rounded-none text-muted-foreground hover:text-foreground">
              <Plus className="h-4 w-4 mr-2" /> Add Line
            </Button>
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
