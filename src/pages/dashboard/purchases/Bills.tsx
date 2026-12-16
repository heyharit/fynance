import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Search, Receipt, AlertTriangle, CheckCircle2, Clock } from 'lucide-react'
import { toast } from '@/components/ui/Toast'

type Bill = {
  id: string
  bill_number: string
  bill_date: string
  due_date: string | null
  status: string
  grand_total: number
  itc_status: string
  vendor: { display_name: string }
}

const STATUS_STYLES: Record<string, string> = {
  DRAFT: 'border-gray-400 text-gray-500 bg-gray-50 dark:bg-gray-900/30',
  POSTED: 'border-blue-500 text-blue-600 bg-blue-50 dark:bg-blue-900/30',
  PAID: 'border-green-500 text-green-600 bg-green-50 dark:bg-green-900/30',
  VOID: 'border-red-400 text-red-500 bg-red-50 dark:bg-red-900/30',
}

const FILTERS = ['ALL', 'DRAFT', 'POSTED', 'PAID', 'VOID']

export function Bills() {
  const { currentOrg } = useOrganization()
  const navigate = useNavigate()
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('ALL')

  useEffect(() => { if (currentOrg) fetch() }, [currentOrg])

  const fetch = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('bills')
      .select('id, bill_number, bill_date, due_date, status, grand_total, itc_status, vendor:vendor_id(display_name)')
      .eq('organization_id', currentOrg!.id)
      .order('bill_date', { ascending: false })
    if (error) { toast('Failed to load bills', 'error'); setLoading(false); return }
    // @ts-ignore
    if (data) setBills(data)
    setLoading(false)
  }

  const filtered = useMemo(() => {
    let result = bills
    if (filter !== 'ALL') result = result.filter(b => b.status === filter)
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(b =>
        b.bill_number.toLowerCase().includes(q) ||
        (b.vendor?.display_name || '').toLowerCase().includes(q)
      )
    }
    return result
  }, [bills, filter, search])

  const currency = currentOrg?.currency ?? 'INR'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
  const totalAll = bills.reduce((s, b) => s + b.grand_total, 0)
  const totalOwed = bills.filter(b => b.status === 'POSTED').reduce((s, b) => s + b.grand_total, 0)
  const totalPaid = bills.filter(b => b.status === 'PAID').reduce((s, b) => s + b.grand_total, 0)
  const today = new Date().toISOString().split('T')[0]
  const overdueCount = bills.filter(b => b.status === 'POSTED' && b.due_date && b.due_date < today).length

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Vendor Bills</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">{bills.length} bills · {fmt(totalAll)} total</p>
        </div>
        <Link to="/app/purchases/bills/new">
          <Button className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
            <Plus className="mr-2 h-4 w-4" /> New Bill
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Bills', value: fmt(totalAll), icon: Receipt, color: 'border-t-primary' },
          { label: 'Amount Owed', value: fmt(totalOwed), icon: Clock, color: 'border-t-orange-500' },
          { label: 'Amount Paid', value: fmt(totalPaid), icon: CheckCircle2, color: 'border-t-green-500' },
          { label: 'Overdue Bills', value: `${overdueCount} bills`, icon: AlertTriangle, color: overdueCount > 0 ? 'border-t-red-500' : 'border-t-gray-400' },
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

      {/* Filters + Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="flex border border-border divide-x divide-border rounded-none">
          {FILTERS.map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 text-xs font-black uppercase tracking-widest transition-colors ${filter === f ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}>
              {f} {f !== 'ALL' && <span className="ml-1 opacity-60">({bills.filter(b => b.status === f).length})</span>}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search bills..."
            className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
          />
        </div>
        {(search || filter !== 'ALL') && (
          <button onClick={() => { setSearch(''); setFilter('ALL') }}
            className="text-xs font-bold text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2">
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-border rounded-none p-16 text-center space-y-4">
          <Receipt className="h-12 w-12 text-muted-foreground/40 mx-auto" />
          <div>
            <p className="font-black text-lg">{search || filter !== 'ALL' ? 'No bills match your filters' : 'No bills yet'}</p>
            <p className="text-muted-foreground text-sm mt-1">{search || filter !== 'ALL' ? 'Try clearing the search or filter.' : 'Record your first vendor bill to track purchases.'}</p>
          </div>
          {!search && filter === 'ALL' && (
            <Link to="/app/purchases/bills/new">
              <Button className="rounded-none bg-primary text-white font-bold uppercase tracking-widest">
                <Plus className="mr-2 h-4 w-4" /> Create First Bill
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="border border-border rounded-none overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {['Bill #', 'Vendor', 'Date', 'Due Date', 'Amount', 'Status', 'ITC'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(b => {
                const isOverdue = b.due_date && b.due_date < today && b.status === 'POSTED'
                return (
                  <tr key={b.id}
                    onClick={() => navigate(`/app/purchases/bills/${b.id}`)}
                    className="hover:bg-muted/40 transition-colors cursor-pointer group">
                    <td className="px-4 py-3 font-mono font-bold group-hover:text-primary transition-colors">{b.bill_number}</td>
                    <td className="px-4 py-3 font-medium">{b.vendor?.display_name || <span className="text-muted-foreground italic">Unknown</span>}</td>
                    <td className="px-4 py-3 text-muted-foreground tabular-nums">{b.bill_date}</td>
                    <td className={`px-4 py-3 tabular-nums ${isOverdue ? 'text-red-600 font-bold' : 'text-muted-foreground'}`}>
                      {b.due_date || '—'}
                      {isOverdue && <span className="ml-1 text-[10px] font-black bg-red-100 text-red-600 px-1">OVERDUE</span>}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">{fmt(b.grand_total)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block border text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-none ${STATUS_STYLES[b.status] || STATUS_STYLES.DRAFT}`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {b.itc_status && b.itc_status !== 'PENDING' ? (
                        <span className={`text-[10px] font-black px-1 py-0.5 border rounded-none ${b.itc_status === 'ELIGIBLE' ? 'border-green-400 text-green-600 bg-green-50' : b.itc_status === 'BLOCKED' ? 'border-red-400 text-red-600 bg-red-50' : 'border-yellow-400 text-yellow-600 bg-yellow-50'}`}>
                          {b.itc_status}
                        </span>
                      ) : <span className="text-muted-foreground text-xs">—</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/20">
                <td colSpan={4} className="px-4 py-3 text-xs font-black uppercase tracking-widest text-muted-foreground">
                  {filtered.length} {filtered.length === 1 ? 'bill' : 'bills'}
                </td>
                <td className="px-4 py-3 font-mono font-black">
                  {fmt(filtered.reduce((s, b) => s + b.grand_total, 0))}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  )
}
