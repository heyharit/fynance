import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { toast } from '@/components/ui/Toast'
import { FileText, ChevronLeft, ChevronRight, Download, Receipt, Briefcase, ArrowDownLeft, ArrowUpRight, BookOpen } from 'lucide-react'
import { Button } from '@/components/ui/Button'

// ─── Types ─────────────────────────────────────────────────────────────────
type DayEntry = {
  id: string
  number: string
  party: string
  amount: number
  status?: string
  mode?: string
  category: 'SALE' | 'PURCHASE' | 'RECEIPT' | 'PAYMENT' | 'JOURNAL'
}

const todayStr = () => new Date().toISOString().split('T')[0]

function addDays(dateStr: string, days: number) {
  const d = new Date(dateStr)
  d.setDate(d.getDate() + days)
  return d.toISOString().split('T')[0]
}

function formatDisplay(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
}

const CATEGORY_META = {
  SALE:     { label: 'Sales',          bg: 'bg-blue-50 dark:bg-blue-950',   border: 'border-l-4 border-blue-500',   icon: Receipt,        text: 'text-blue-700 dark:text-blue-300' },
  PURCHASE: { label: 'Purchases',      bg: 'bg-orange-50 dark:bg-orange-950', border: 'border-l-4 border-orange-500', icon: Briefcase,      text: 'text-orange-700 dark:text-orange-300' },
  RECEIPT:  { label: 'Receipts',       bg: 'bg-green-50 dark:bg-green-950', border: 'border-l-4 border-green-500',  icon: ArrowDownLeft,  text: 'text-green-700 dark:text-green-300' },
  PAYMENT:  { label: 'Payments',       bg: 'bg-red-50 dark:bg-red-950',     border: 'border-l-4 border-red-500',    icon: ArrowUpRight,   text: 'text-red-700 dark:text-red-300' },
  JOURNAL:  { label: 'Journal Entries',bg: 'bg-purple-50 dark:bg-purple-950',border: 'border-l-4 border-purple-500',icon: BookOpen,       text: 'text-purple-700 dark:text-purple-300' },
}

// ─── Component ──────────────────────────────────────────────────────────────
export function DayBook() {
  const { currentOrg } = useOrganization()
  const [date, setDate] = useState(todayStr())
  const [entries, setEntries] = useState<DayEntry[]>([])
  const [loading, setLoading] = useState(false)

  const fetchDayBook = async (d: string) => {
    if (!currentOrg) return
    setLoading(true)
    try {
      const [invRes, billRes, payRes, jRes] = await Promise.all([
        supabase.from('invoices').select('id, invoice_number, grand_total, status, customers(display_name)')
          .eq('organization_id', currentOrg.id).eq('invoice_date', d).neq('status', 'DRAFT'),
        supabase.from('bills').select('id, bill_number, grand_total, status, vendors(display_name)')
          .eq('organization_id', currentOrg.id).eq('bill_date', d).neq('status', 'DRAFT'),
        supabase.from('payment_entries').select('id, entry_number, amount, type, payment_mode, narration')
          .eq('organization_id', currentOrg.id).eq('entry_date', d).eq('status', 'POSTED'),
        supabase.from('journal_entries').select('id, entry_number, description')
          .eq('organization_id', currentOrg.id).eq('entry_date', d).eq('status', 'POSTED'),
      ])
      const result: DayEntry[] = [
        ...((invRes.data || []).map((r: any) => ({ id: r.id, number: r.invoice_number, party: r.customers?.display_name ?? 'Walk-in', amount: r.grand_total, status: r.status, category: 'SALE' as const }))),
        ...((billRes.data || []).map((r: any) => ({ id: r.id, number: r.bill_number, party: r.vendors?.display_name ?? 'Unknown', amount: r.grand_total, status: r.status, category: 'PURCHASE' as const }))),
        ...((payRes.data || []).filter((r: any) => r.type === 'RECEIPT').map((r: any) => ({ id: r.id, number: r.entry_number, party: r.narration ?? '—', amount: r.amount, mode: r.payment_mode, category: 'RECEIPT' as const }))),
        ...((payRes.data || []).filter((r: any) => r.type === 'PAYMENT').map((r: any) => ({ id: r.id, number: r.entry_number, party: r.narration ?? '—', amount: r.amount, mode: r.payment_mode, category: 'PAYMENT' as const }))),
        ...((jRes.data || []).map((r: any) => ({ id: r.id, number: r.entry_number, party: r.description ?? '—', amount: 0, category: 'JOURNAL' as const }))),
      ]
      setEntries(result)
    } catch {
      toast('Failed to load day book', 'error')
    }
    setLoading(false)
  }

  useEffect(() => { if (currentOrg) fetchDayBook(date) }, [currentOrg, date])

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const totalSales     = entries.filter(e => e.category === 'SALE').reduce((s, e) => s + e.amount, 0)
  const totalPurchases = entries.filter(e => e.category === 'PURCHASE').reduce((s, e) => s + e.amount, 0)
  const totalReceipts  = entries.filter(e => e.category === 'RECEIPT').reduce((s, e) => s + e.amount, 0)
  const totalPayments  = entries.filter(e => e.category === 'PAYMENT').reduce((s, e) => s + e.amount, 0)
  const netFlow = totalReceipts - totalPayments

  const exportCSV = () => {
    const rows = [
      ['Type', 'Number', 'Party', 'Amount', 'Status/Mode'],
      ...entries.map(e => [e.category, e.number, e.party, e.amount.toFixed(2), e.status ?? e.mode ?? '']),
    ]
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `daybook-${date}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const categories = (['SALE', 'PURCHASE', 'RECEIPT', 'PAYMENT', 'JOURNAL'] as const).filter(cat => entries.some(e => e.category === cat))

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            <FileText className="h-8 w-8" />Day Book
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">{formatDisplay(date)}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setDate(d => addDays(d, -1))} className="p-2 border-2 border-border hover:border-primary hover:text-primary transition-colors rounded-none">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <input type="date" value={date} onChange={e => setDate(e.target.value)}
            className="border-2 border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" />
          <button onClick={() => setDate(d => addDays(d, 1))} className="p-2 border-2 border-border hover:border-primary hover:text-primary transition-colors rounded-none" disabled={date >= todayStr()}>
            <ChevronRight className="h-5 w-5" />
          </button>
          <button onClick={() => setDate(todayStr())} className="px-4 py-2 text-xs font-black uppercase tracking-widest border-2 border-border hover:border-primary hover:text-primary transition-colors rounded-none">Today</button>
          <Button onClick={exportCSV} variant="outline" className="rounded-none font-black uppercase tracking-widest text-xs gap-2">
            <Download className="h-4 w-4" />CSV
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Sales',    value: fmt(totalSales),     color: 'border-t-blue-500',   icon: Receipt },
          { label: 'Total Purchases', value: fmt(totalPurchases), color: 'border-t-orange-500', icon: Briefcase },
          { label: 'Receipts In',   value: fmt(totalReceipts),  color: 'border-t-green-500',  icon: ArrowDownLeft },
          { label: 'Payments Out',  value: fmt(totalPayments),  color: 'border-t-red-500',    icon: ArrowUpRight },
        ].map(c => (
          <div key={c.label} className={`border border-border border-t-4 ${c.color} p-5 bg-background`}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">{c.label}</p>
              <c.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-lg font-black tabular-nums">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Net Flow */}
      {(totalReceipts > 0 || totalPayments > 0) && (
        <div className={`border-2 ${netFlow >= 0 ? 'border-green-500 bg-green-50 dark:bg-green-950/30' : 'border-red-500 bg-red-50 dark:bg-red-950/30'} p-4 flex items-center justify-between`}>
          <span className="font-black uppercase tracking-widest text-sm">Net Cash Flow</span>
          <span className={`font-black text-xl tabular-nums ${netFlow >= 0 ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`}>
            {netFlow >= 0 ? '+' : ''}{fmt(netFlow)}
          </span>
        </div>
      )}

      {/* Entries by Category */}
      {loading ? <TableSkeleton rows={8} cols={4} /> : entries.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <FileText className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No transactions on this date</p>
          <p className="text-sm text-muted-foreground">Try navigating to a different date.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {categories.map(cat => {
            const meta = CATEGORY_META[cat]
            const catEntries = entries.filter(e => e.category === cat)
            const catTotal = catEntries.reduce((s, e) => s + e.amount, 0)
            return (
              <div key={cat} className="border border-border overflow-x-auto">
                <div className={`flex items-center justify-between px-4 py-3 ${meta.bg} ${meta.border}`}>
                  <div className="flex items-center gap-2">
                    <meta.icon className={`h-4 w-4 ${meta.text}`} />
                    <span className={`font-black uppercase tracking-widest text-sm ${meta.text}`}>{meta.label}</span>
                    <span className={`text-xs font-bold ${meta.text} opacity-70`}>({catEntries.length})</span>
                  </div>
                  {catTotal > 0 && <span className={`font-black tabular-nums ${meta.text}`}>{fmt(catTotal)}</span>}
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/20">
                      <th className="text-left px-4 py-2 font-black text-xs uppercase tracking-widest">Number</th>
                      <th className="text-left px-4 py-2 font-black text-xs uppercase tracking-widest">Party / Description</th>
                      {cat !== 'JOURNAL' && <th className="text-right px-4 py-2 font-black text-xs uppercase tracking-widest">Amount</th>}
                      <th className="text-left px-4 py-2 font-black text-xs uppercase tracking-widest">Status / Mode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {catEntries.map(e => (
                      <tr key={e.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-2.5 font-mono font-bold text-sm">{e.number}</td>
                        <td className="px-4 py-2.5 font-medium">{e.party}</td>
                        {cat !== 'JOURNAL' && <td className="px-4 py-2.5 font-mono text-right">{fmt(e.amount)}</td>}
                        <td className="px-4 py-2.5">
                          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground border border-border px-1.5 py-0.5">
                            {e.status ?? e.mode ?? '—'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
