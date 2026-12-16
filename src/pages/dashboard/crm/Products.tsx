import { useEffect, useState } from 'react'
import { toast } from '@/components/ui/Toast'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { getTerms } from '@/lib/terminology'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Combobox } from '@/components/ui/Combobox'
import { Printer, Plus, Search } from 'lucide-react'

type Product = {
  id: string
  name: string
  description: string
  selling_price: number
  barcode: string
  hsn_code: string
  tax_rate_id: string
}

type TaxRate = {
  id: string
  name: string
  rate: number
}

export function Products() {
  const { currentOrg } = useOrganization()
  const T = getTerms(currentOrg?.industry_type)
  const navigate = useNavigate()
  
  const [products, setProducts] = useState<Product[]>([])
  const [taxRates, setTaxRates] = useState<TaxRate[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [newProduct, setNewProduct] = useState({ name: '', description: '', selling_price: '', barcode: '', hsn_code: '', tax_rate_id: '' })

  const [showAddTax, setShowAddTax] = useState(false)
  const [newTaxName, setNewTaxName] = useState('')
  const [newTaxRate, setNewTaxRate] = useState('')

  useEffect(() => {
    if (currentOrg) {
      fetchProducts()
      fetchTaxRates()
    }
  }, [currentOrg])

  const fetchProducts = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('organization_id', currentOrg!.id)
      .order('name')
    
    if (data) setProducts(data)
    setLoading(false)
  }

  const fetchTaxRates = async () => {
    const { data } = await supabase
      .from('tax_rates')
      .select('*')
      .eq('organization_id', currentOrg!.id)
    if (data) setTaxRates(data)
  }

  const handleAddTax = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!newTaxName.trim() || !newTaxRate) return
    
    const { data, error } = await supabase.from('tax_rates').insert({
      organization_id: currentOrg!.id,
      name: newTaxName.trim(),
      rate: parseFloat(newTaxRate)
    }).select().single()
    
    if (error) {
      setError(error.message.includes('unique') ? 'Tax rate name already exists.' : error.message)
    } else if (data) {
      setNewTaxName('')
      setNewTaxRate('')
      setShowAddTax(false)
      setNewProduct({...newProduct, tax_rate_id: data.id})
      fetchTaxRates()
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!currentOrg) return
    const { error } = await supabase.from('products').insert({
      organization_id: currentOrg.id,
      name: newProduct.name,
      description: newProduct.description,
      selling_price: parseFloat(newProduct.selling_price) || 0,
      barcode: newProduct.barcode || null, // Trigger auto-gen if null
      hsn_code: newProduct.hsn_code || null,
      tax_rate_id: newProduct.tax_rate_id || null
    })
    
    if (error) {
      if (error.message.includes('unique_org_barcode')) {
        setError("A product with this barcode already exists in your catalog.")
      } else {
        setError(error.message)
      }
    } else {
      setNewProduct({ name: '', description: '', selling_price: '', barcode: '', hsn_code: '', tax_rate_id: '' })
      setIsCreating(false)
      fetchProducts()
    }
  }

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  const handlePrint = () => {
    if (selectedIds.size === 0) return toast('Select at least one product to print barcodes', 'warning')
    const ids = Array.from(selectedIds).join(',')
    navigate(`/app/crm/products/print?ids=${ids}`)
  }

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (p.barcode && p.barcode.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (p.hsn_code && p.hsn_code.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-black tracking-tighter uppercase">{T.products} Catalog</h2>
          <p className="text-muted-foreground font-light mt-1">Manage inventory, HSN codes, and physical POS barcodes.</p>
        </div>
        <div className="flex gap-4">
          {selectedIds.size > 0 && (
            <Button onClick={handlePrint} variant="outline" className="border-primary text-primary hover:bg-primary/10">
              <Printer className="mr-2 h-4 w-4" /> Print {selectedIds.size} Labels
            </Button>
          )}
          <Button onClick={() => setIsCreating(true)} className="bg-foreground text-background hover:opacity-90">
            <Plus className="mr-2 h-4 w-4" /> New Product
          </Button>
        </div>
      </div>

      {isCreating && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle>Register New Product</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              {error && (
                <div className="flex items-center gap-3 p-4 mb-4 bg-destructive/10 border border-destructive/50 text-destructive font-medium text-sm">
                  <p>{error}</p>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Name</label>
                  <Input value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} required />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Price</label>
                  <Input type="number" step="0.01" value={newProduct.selling_price} onChange={e => setNewProduct({...newProduct, selling_price: e.target.value})} required />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">HSN / SAC Code</label>
                  <Input 
                    value={newProduct.hsn_code} 
                    onChange={e => setNewProduct({...newProduct, hsn_code: e.target.value})} 
                    placeholder="e.g. 998311" 
                  />
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Default Tax Rate</label>
                    <button type="button" onClick={() => setShowAddTax(!showAddTax)} className="text-xs font-bold text-primary hover:underline">
                      {showAddTax ? 'Cancel' : '+ New Tax'}
                    </button>
                  </div>
                  
                  {showAddTax ? (
                    <div className="flex items-end gap-2 p-3 border border-border bg-muted/10">
                      <div className="flex-1 space-y-1">
                        <label className="text-[10px] font-bold uppercase text-muted-foreground">Name (e.g. GST 18%)</label>
                        <Input value={newTaxName} onChange={e => setNewTaxName(e.target.value)} className="h-10 rounded-none border-border" />
                      </div>
                      <div className="w-20 space-y-1">
                        <label className="text-[10px] font-bold uppercase text-muted-foreground">Rate (%)</label>
                        <Input type="number" step="0.01" value={newTaxRate} onChange={e => setNewTaxRate(e.target.value)} className="h-10 rounded-none border-border" />
                      </div>
                      <Button type="button" onClick={handleAddTax} className="h-10 rounded-none px-4"><Plus className="h-4 w-4" /></Button>
                    </div>
                  ) : (
                    <Combobox 
                      options={[{value: '', label: 'No Tax'}, ...taxRates.map(t => ({ value: t.id, label: `${t.name} (${t.rate}%)` }))]}
                      value={newProduct.tax_rate_id}
                      onChange={val => setNewProduct({...newProduct, tax_rate_id: val})}
                      placeholder="Select default tax..."
                    />
                  )}
                </div>

                <div className="space-y-2 col-span-2 md:col-span-1">
                  <label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Custom Barcode (Optional)</label>
                  <Input 
                    value={newProduct.barcode} 
                    onChange={e => setNewProduct({...newProduct, barcode: e.target.value})} 
                    placeholder="Leave blank to auto-generate" 
                  />
                </div>
                <div className="space-y-2 col-span-2 md:col-span-1">
                  <label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Description</label>
                  <Input value={newProduct.description} onChange={e => setNewProduct({...newProduct, description: e.target.value})} />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsCreating(false)}>Cancel</Button>
                <Button type="submit">{`Save ${T.product}`}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <div className="p-4 border-b border-border flex items-center gap-2">
          <Search className="text-muted-foreground h-5 w-5" />
          <input 
            type="text" 
            placeholder="Search by name, barcode, or HSN..." 
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="bg-transparent border-none outline-none w-full text-sm placeholder:text-muted-foreground"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/30">
              <tr>
                <th className="p-4 w-12">
                  <input 
                    type="checkbox" 
                    onChange={(e) => {
                      if (e.target.checked) setSelectedIds(new Set(filteredProducts.map(p => p.id)))
                      else setSelectedIds(new Set())
                    }}
                    checked={selectedIds.size === filteredProducts.length && filteredProducts.length > 0}
                  />
                </th>
                <th className="p-4 font-bold uppercase tracking-widest text-muted-foreground">Barcode / SKU</th>
                <th className="p-4 font-bold uppercase tracking-widest text-muted-foreground">HSN/SAC</th>
                <th className="p-4 font-bold uppercase tracking-widest text-muted-foreground">Name</th>
                <th className="p-4 font-bold uppercase tracking-widest text-muted-foreground">Price</th>
                <th className="p-4 font-bold uppercase tracking-widest text-muted-foreground">Tax</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={6} className="p-4 text-center">Loading catalog...</td></tr>
              ) : filteredProducts.length === 0 ? (
                <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">{`No ${T.products.toLowerCase()} found.`}</td></tr>
              ) : (
                filteredProducts.map(product => (
                  <tr key={product.id} className="hover:bg-muted/10 transition-colors">
                    <td className="p-4">
                      <input 
                        type="checkbox" 
                        checked={selectedIds.has(product.id)}
                        onChange={() => toggleSelect(product.id)}
                      />
                    </td>
                    <td className="p-4 font-mono text-primary font-bold">{product.barcode || '-'}</td>
                    <td className="p-4 font-mono text-muted-foreground">{product.hsn_code || '-'}</td>
                    <td className="p-4 font-medium">{product.name}</td>
                    <td className="p-4">{currentOrg?.currency} {(product.selling_price || 0).toFixed(2)}</td>
                    <td className="p-4 text-muted-foreground">
                      {product.tax_rate_id ? taxRates.find(t => t.id === product.tax_rate_id)?.name || 'Taxed' : 'None'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}


