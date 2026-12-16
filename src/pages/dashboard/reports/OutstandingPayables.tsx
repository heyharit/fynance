import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { toast } from '@/components/ui/Toast'
import { ArrowUpRight, ChevronDown, ChevronRight, AlertTriangle, CheckCircle2, Clock } from 'lucide-react'

type Bill = {
  id: string
  bill_number: string
  bill_date: string
  due_date: string | null
  grand_total: number
  status: string
  vendors: { display_name: string; tax_number: string | null } | null
}

type VendorGroup = {
  name: string
  gstin: string | null
  bills: Bill[]
  total: number
}

type FilterType = 'ALL' | 'OVERDUE' | 'DUE_THIS_WEEK' | 'DUE_THIS_MONTH'

function getDaysDiff(dateStr: string | null) {
  if (!dateStr) return null
  const due = new Date(dateStr + 'T00:00:00')
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return Math.floor((due.getTime() - today.getTime()) / 86400000)
}

export function OutstandingPayables() {
  const { currentOrg } = useOrganization()
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterType>('ALL')
  const [expandedVendors, setExpandedVendors] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')

  const fetchPayables = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('bills')
      .select('id, bill_number, bill_date, due_date, grand_total, status, vendors(display_name, tax_number)')
      .eq('organization_id', currentOrg.id)
      .in('status', ['POSTED', 'OVERDUE', 'RECEIVED'])
      .order('due_date', { ascending: true, nullsFirst: false })
    if (error) { toast('Failed to load payables', 'error'); setLoading(false); return }
    setBills((data ?? []) as unknown as Bill[])
    setLoading(false)
  }

  useEffect(() => { if (currentOrg) fetchPayables() }, [currentOrg])

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const filtered = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    return bills.filter(bill => {
      const days = getDaysDiff(bill.due_date)
      if (filter === 'OVERDUE' && (days === null || days >= 0)) return false
      if (filter === 'DUE_THIS_WEEK' && (days === null || days < 0 || days > 7)) return false
      if (filter === 'DUE_THIS_MONTH') {
        if (!bill.due_date) return false
        const d = new Date(bill.due_date)
        if (d < today || d > endOfMonth) return false
      }
      if (search) {
        const q = search.toLowerCase()
        return bill.bill_number.toLowerCase().includes(q) || (bill.vendors?.display_name ?? '').toLowerCase().includes(q)
      }
      return true
    })
  }, [bills, filter, search])

  const groups = useMemo(() => {
    const map = new Map<string, VendorGroup>()
    filtered.forEach(bill => {
      const key = bill.vendors?.display_name ?? 'Unknown Vendor'
      if (!map.has(key)) map.set(key, { name: key, gstin: bill.vendors?.tax_number ?? null, bills: [], total: 0 })
      const g = map.get(key)!
      g.bills.push(bill)
      g.total += bill.grand_total
    })
    return Array.from(map.values()).sort((a, b) => b.total - a.total)
  }, [filtered])

  const totalPayable = filtered.reduce((s, b) => s + b.grand_total, 0)
  const overdueCount = bills.filter(b => getDaysDiff(b.due_date) !== null && getDaysDiff(b.due_date)! < 0).length
  const overdueAmount = bills.filter(b => getDaysDiff(b.due_date) !== null && getDaysDiff(b.due_date)! < 0).reduce((s, b) => s + b.grand_total, 0)
  const thisMonthAmount = bills.filter(b => {
    if (!b.due_date) return false
    const d = new Date(b.due_date); const today = new Date()
    return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear() && getDaysDiff(b.due_date)! >= 0
  }).reduce((s, b) => s + b.grand_total, 0)

  const toggleVendor = (name: string) => {
    setExpandedVendors(prev => { const next = new Set(prev); if (next.has(name)) next.delete(name); else next.add(name); return next })
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            <ArrowUpRight className="h-8 w-8 text-red-600" />Outstanding Payables
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Money you owe — {bills.length} bills</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Total Payable</p>
          <p className="text-3xl font-black tabular-nums text-red-600">{fmt(totalPayable)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Creditors',  value: String(groups.length),  color: 'border-t-primary',    icon: ArrowUpRight },
          { label: 'Total Payable',    value: fmt(totalPayable),      color: 'border-t-red-500',    icon: CheckCircle2 },
          { label: 'Overdue',          value: fmt(overdueAmount),     color: 'border-t-red-700',    icon: AlertTriangle, sub: `${overdueCount} bills` },
          { label: 'Due This Month',   value: fmt(thisMonthAmount),   color: 'border-t-yellow-500', icon: Clock },
        ].map(c => (
          <div key={c.label} className={`border border-border border-t-4 ${c.color} p-5 bg-background`}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">{c.label}</p>
              <c.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-lg font-black tabular-nums">{c.value}</p>
            {c.sub && <p className="text-xs text-muted-foreground mt-1">{c.sub}</p>}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex border border-border divide-x divide-border">
          {(['ALL', 'OVERDUE', 'DUE_THIS_WEEK', 'DUE_THIS_MONTH'] as FilterType[]).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 text-xs font-black uppercase tracking-widest transition-colors ${filter === f ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}>
              {f.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search vendor or bill..."
          className="border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary flex-1 max-w-xs" />
      </div>

      {loading ? <TableSkeleton rows={8} cols={5} /> : groups.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <CheckCircle2 className="h-12 w-12 text-green-500/50 mx-auto" />
          <p className="font-black uppercase tracking-widest text-green-700 dark:text-green-300">You're all paid up!</p>
          <p className="text-sm text-muted-foreground">No outstanding payables match your filter.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map(g => {
            const isExpanded = !expandedVendors.has(g.name)
            return (
              <div key={g.name} className="border border-border overflow-hidden">
                <button onClick={() => toggleVendor(g.name)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-muted/30 hover:bg-muted/50 transition-colors text-left">
                  <div className="flex items-center gap-3">
                    {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                    <span className="font-black">{g.name}</span>
                    {g.gstin && <span className="text-xs font-mono text-muted-foreground border border-border px-1.5 py-0.5">{g.gstin}</span>}
                    <span className="text-xs text-muted-foreground">{g.bills.length} bill{g.bills.length !== 1 ? 's' : ''}</span>
                  </div>
                  <span className="font-black text-lg tabular-nums text-red-600">{fmt(g.total)}</span>
                </button>
                {isExpanded && (
                  <div className="overflow-x-auto"><table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-t border-border bg-muted/10">
                        {['Bill #', 'Bill Date', 'Due Date', 'Days', 'Amount', 'Status'].map(h => (
                          <th key={h} className="text-left px-4 py-2 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {g.bills.map(bill => {
                        const days = getDaysDiff(bill.due_date)
                        const isOverdue = days !== null && days < 0
                        return (
                          <tr key={bill.id} className={`hover:bg-muted/30 transition-colors ${isOverdue ? 'border-l-4 border-red-500' : ''}`}>
                            <td className="px-4 py-2.5 font-mono font-bold">{bill.bill_number}</td>
                            <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{bill.bill_date}</td>
                            <td className="px-4 py-2.5 tabular-nums">{bill.due_date ?? '—'}</td>
                            <td className={`px-4 py-2.5 font-bold tabular-nums ${isOverdue ? 'text-red-600' : days !== null && days <= 7 ? 'text-yellow-600' : 'text-green-600'}`}>
                              {days === null ? '—' : isOverdue ? `${Math.abs(days)}d overdue` : days === 0 ? 'Due today' : `${days}d left`}
                            </td>
                            <td className="px-4 py-2.5 font-mono font-bold">{fmt(bill.grand_total)}</td>
                            <td className="px-4 py-2.5">
                              <span className={`text-[10px] font-black uppercase tracking-widest border px-1.5 py-0.5 ${isOverdue ? 'border-red-500 text-red-600' : 'border-border text-muted-foreground'}`}>
                                {isOverdue ? 'OVERDUE' : bill.status}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table></div>
                )}
              </div>
            )
          })}
          <div className="border-2 border-foreground p-4 flex items-center justify-between bg-muted/20">
            <span className="font-black uppercase tracking-widest">Grand Total Payable</span>
            <span className="font-black text-2xl tabular-nums text-red-600">{fmt(totalPayable)}</span>
          </div>
        </div>
      )}
    </div>
  )
}
