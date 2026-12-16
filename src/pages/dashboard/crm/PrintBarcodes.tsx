import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import Barcode from 'react-barcode'
import { ArrowLeft, Printer } from 'lucide-react'

type Product = {
  id: string
  name: string
  selling_price: number
  barcode: string
}

export function PrintBarcodes() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [products, setProducts] = useState<Product[]>([])
  
  useEffect(() => {
    const ids = searchParams.get('ids')?.split(',')
    if (ids && ids.length > 0) {
      supabase
        .from('products')
        .select('*')
        .in('id', ids)
        .then(({ data }) => {
          if (data) setProducts(data.filter(p => p.barcode))
        })
    }
  }, [searchParams])

  return (
    <div className="bg-white min-h-screen text-black">
      {/* Non-printable controls */}
      <div className="print:hidden p-6 border-b flex justify-between items-center bg-background text-foreground">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="hover:text-primary transition-colors">
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div>
            <h1 className="text-2xl font-black uppercase tracking-widest">Barcode Print Studio</h1>
            <p className="text-muted-foreground text-sm">Loaded {products.length} products. Optimized for A4 Label Sheets.</p>
          </div>
        </div>
        <button 
          onClick={() => window.print()} 
          className="bg-primary text-primary-foreground px-6 py-3 font-bold uppercase tracking-widest flex items-center gap-2 hover:opacity-90"
        >
          <Printer className="h-5 w-5" /> Print Now
        </button>
      </div>

      {/* Printable Area (A4 Sticker Sheet Grid) */}
      <div className="p-8 print:p-0">
        <div className="grid grid-cols-3 gap-x-4 gap-y-8" style={{ width: '210mm' }}>
          {products.map(p => (
            <div key={p.id} className="flex flex-col items-center justify-center border border-dashed border-gray-300 p-4 print:border-none" style={{ width: '66mm', height: '38mm' }}>
              <div className="text-xs font-bold truncate w-full text-center mb-1">{p.name}</div>
              <Barcode 
                value={p.barcode} 
                format="CODE128"
                width={1.5}
                height={40}
                fontSize={12}
                margin={0}
                displayValue={true}
                background="#ffffff"
                lineColor="#000000"
              />
              <div className="text-sm font-black mt-1">₹{(p.selling_price || 0).toFixed(2)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
