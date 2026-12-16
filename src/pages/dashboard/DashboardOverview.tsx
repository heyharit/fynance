import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/LabelCard'
import { PageSkeleton } from '@/components/ui/Skeleton'
import {
  Wallet, Receipt, CreditCard, Activity, Eye, EyeOff,
  FileText, BookOpen, Kanban, TrendingUp, TrendingDown,
  AlertTriangle, CheckCircle2, Clock, ArrowRight, Plus,
  BarChart3, Zap
} from 'lucide-react'
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, BarChart, Bar, Cell
} from 'recharts'

interface RecentInvoice {
  invoice_number: string
  invoice_date: string
  grand_total: number
  status: string
  customers: { display_name: string } | null
}

interface DueBill {
  bill_number: string
  due_date: string
  grand_total: number
  vendors: { display_name: string } | null
}

const fmt = (n: number, currency: string) =>
  `${currency} ${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function DashboardOverview() {
  const { currentOrg } = useOrganization()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [showProfit, setShowProfit] = useState(false)
  const [metrics, setMetrics] = useState({ cash: 0, receivables: 0, payables: 0, revenue: 0, expenses: 0 })
  const [recentInvoices, setRecentInvoices] = useState<RecentInvoice[]>([])
  const [dueBills, setDueBills] = useState<DueBill[]>([])
  const [cashFlowData, setCashFlowData] = useState<{ name: string; in: number; out: number }[]>([])
  const [overdueCount, setOverdueCount] = useState(0)

  useEffect(() => { if (currentOrg) fetchAll() }, [currentOrg])

  const fetchAll = async () => {
    setLoading(true)
    await Promise.all([fetchMetrics(), fetchRecentInvoices(), fetchDueBills(), fetchCashFlow()])
    setLoading(false)
  }

  const fetchMetrics = async () => {
    const { data: balances } = await supabase
      .from('account_balances').select('*').eq('organization_id', currentOrg!.id)
    if (balances) {
      let cash = 0, ar = 0, ap = 0, rev = 0, exp = 0
      balances.forEach((b) => {
        if (b.type === 'ASSET' && b.name.toLowerCase().includes('cash')) cash += b.balance
        if (b.code === '1200') ar += b.balance
        if (b.code === '2000') ap += b.balance
        if (b.type === 'REVENUE') rev += b.balance
        if (b.type === 'EXPENSE') exp += b.balance
      })
      setMetrics({ cash, receivables: ar, payables: ap, revenue: rev, expenses: exp })
    }
  }

  const fetchRecentInvoices = async () => {
    const today = new Date().toISOString().split('T')[0]
    const { data } = await supabase
      .from('invoices')
      .select('invoice_number, invoice_date, grand_total, due_date, status, customers(display_name)')
      .eq('organization_id', currentOrg!.id)
      .in('status', ['POSTED', 'OVERDUE'])
      .order('created_at', { ascending: false })
      .limit(5)
    if (data) {
      const enriched = (data as any[]).map((inv) => ({
        ...inv,
        status: inv.due_date && inv.due_date < today && inv.status === 'POSTED' ? 'OVERDUE' : inv.status
      }))
      setRecentInvoices(enriched as RecentInvoice[])
      setOverdueCount(enriched.filter((i) => i.status === 'OVERDUE').length)
    }
  }

  const fetchDueBills = async () => {
    const { data } = await supabase
      .from('bills')
      .select('bill_number, due_date, grand_total, vendors(display_name)')
      .eq('organization_id', currentOrg!.id)
      .not('status', 'eq', 'PAID')
      .not('due_date', 'is', null)
      .order('due_date', { ascending: true })
      .limit(5)
    if (data) setDueBills(data as unknown as DueBill[])
  }

  const fetchCashFlow = async () => {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date()
      d.setMonth(d.getMonth() - (5 - i))
      return { name: d.toLocaleString('en-IN', { month: 'short' }), year: d.getFullYear(), month: d.getMonth() + 1 }
    })
    const startDate = `${months[0].year}-${String(months[0].month).padStart(2, '0')}-01`
    const { data } = await supabase
      .from('journal_entry_lines')
      .select('debit, credit, journal_entries!inner(entry_date, status, organization_id), accounts!inner(type)')
      .eq('journal_entries.organization_id', currentOrg!.id)
      .eq('journal_entries.status', 'POSTED')
      .gte('journal_entries.entry_date', startDate)
    const chartData = months.map(m => {
      const monthStr = `${m.year}-${String(m.month).padStart(2, '0')}`
      const monthLines = (data || []).filter((l: any) => l.journal_entries?.entry_date?.startsWith(monthStr))
      const inflow = monthLines.filter((l: any) => l.accounts?.type === 'REVENUE').reduce((sum: number, l: any) => sum + (Number(l.credit) || 0), 0)
      const outflow = monthLines.filter((l: any) => l.accounts?.type === 'EXPENSE').reduce((sum: number, l: any) => sum + (Number(l.debit) || 0), 0)
      return { name: m.name, in: Math.round(inflow), out: Math.round(outflow) }
    })
    setCashFlowData(chartData)
  }

  if (loading) return <PageSkeleton />

  const today = new Date().toISOString().split('T')[0]
  const currency = currentOrg?.currency ?? '₹'
  const netProfit = metrics.revenue - metrics.expenses
  const profitPositive = netProfit >= 0
  const hasFlowData = cashFlowData.some(d => d.in > 0 || d.out > 0)
  const profitMargin = metrics.revenue > 0 ? Math.round((netProfit / metrics.revenue) * 100) : 0

  const barData = [
    { name: 'Revenue', value: metrics.revenue, fill: '#22c55e' },
    { name: 'Expenses', value: metrics.expenses, fill: '#ef4444' },
    { name: 'Net', value: Math.abs(netProfit), fill: profitPositive ? '#2563eb' : '#f97316' },
  ]

  const quickActions = [
    { label: 'New Invoice', icon: Receipt, path: '/app/sales/invoices/new', accent: 'hover:border-blue-500 hover:text-blue-500 hover:bg-blue-500/5' },
    { label: 'New Bill', icon: FileText, path: '/app/purchases/bills/new', accent: 'hover:border-orange-500 hover:text-orange-500 hover:bg-orange-500/5' },
    { label: 'Journal Entry', icon: BookOpen, path: '/app/accounting/journals/new', accent: 'hover:border-purple-500 hover:text-purple-500 hover:bg-purple-500/5' },
    { label: 'Sales Pipeline', icon: Kanban, path: '/app/crm/pipeline', accent: 'hover:border-green-500 hover:text-green-500 hover:bg-green-500/5' },
    { label: 'GSTR-1', icon: BarChart3, path: '/app/gst/gstr1', accent: 'hover:border-primary hover:text-primary hover:bg-primary/5' },
    { label: 'ITC Workbench', icon: Zap, path: '/app/gst/itc', accent: 'hover:border-yellow-500 hover:text-yellow-500 hover:bg-yellow-500/5' },
  ]

  return (
    <div className="pb-16 space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">

      {/* Hero Header */}
      <div className="relative overflow-hidden border border-border bg-muted/20 p-8">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mb-2">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
            <h1 className="text-4xl lg:text-5xl font-black tracking-tighter uppercase leading-none">
              {currentOrg?.name}
            </h1>
            <p className="text-muted-foreground mt-2 font-mono text-sm">Financial Command Center · Real-time data</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {overdueCount > 0 && (
              <div className="flex items-center gap-2 px-4 py-2 border border-destructive/50 bg-destructive/10 text-destructive">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-xs font-black uppercase tracking-widest">{overdueCount} Overdue</span>
              </div>
            )}
            <div className="flex items-center gap-2 px-4 py-2 border border-border bg-background">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
              </span>
              <span className="text-xs font-black uppercase tracking-widest text-muted-foreground">Live Sync</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-t-4 border-t-blue-500 rounded-none hover:shadow-lg transition-all cursor-pointer group" onClick={() => navigate('/app/accounting/journals')}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Cash Balance</p>
              <Wallet className="h-4 w-4 text-blue-500" />
            </div>
            <p className="text-2xl lg:text-3xl font-black tabular-nums leading-none">{fmt(metrics.cash, currency)}</p>
            <p className="text-xs text-muted-foreground mt-2">Live from chart of accounts</p>
            <div className="mt-3 flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity">
              View Journals <ArrowRight className="h-3 w-3" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-t-4 border-t-green-500 rounded-none hover:shadow-lg transition-all cursor-pointer group" onClick={() => navigate('/app/sales/invoices')}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Receivables</p>
              <Receipt className="h-4 w-4 text-green-500" />
            </div>
            <p className="text-2xl lg:text-3xl font-black tabular-nums leading-none">{fmt(metrics.receivables, currency)}</p>
            <p className="text-xs text-muted-foreground mt-2">Awaiting from customers</p>
            <div className="mt-3 flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-green-500 opacity-0 group-hover:opacity-100 transition-opacity">
              View Invoices <ArrowRight className="h-3 w-3" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-t-4 border-t-red-500 rounded-none hover:shadow-lg transition-all cursor-pointer group" onClick={() => navigate('/app/purchases/bills')}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Payables</p>
              <CreditCard className="h-4 w-4 text-red-500" />
            </div>
            <p className="text-2xl lg:text-3xl font-black tabular-nums leading-none">{fmt(metrics.payables, currency)}</p>
            <p className="text-xs text-muted-foreground mt-2">Owed to vendors</p>
            <div className="mt-3 flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
              View Bills <ArrowRight className="h-3 w-3" />
            </div>
          </CardContent>
        </Card>

        <Card className={`border-t-4 ${profitPositive ? 'border-t-primary' : 'border-t-destructive'} rounded-none hover:shadow-lg transition-all`}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Net Profit</p>
                <button onClick={(e) => { e.stopPropagation(); setShowProfit(!showProfit) }} className="text-muted-foreground hover:text-foreground transition-colors">
                  {showProfit ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                </button>
              </div>
              {profitPositive
                ? <TrendingUp className="h-4 w-4 text-primary" />
                : <TrendingDown className="h-4 w-4 text-destructive" />}
            </div>
            <p className={`text-2xl lg:text-3xl font-black tabular-nums leading-none ${profitPositive ? 'text-primary' : 'text-destructive'}`}>
              {showProfit ? fmt(netProfit, currency) : `${currency} ••••••`}
            </p>
            <p className="text-xs text-muted-foreground mt-2">Revenue − Expenses</p>
            <div className={`mt-2 text-[10px] font-black uppercase ${profitPositive ? 'text-primary' : 'text-destructive'}`}>
              {showProfit && metrics.revenue > 0 ? `${profitMargin}% margin` : profitPositive ? '▲ Profitable' : '▼ Loss-making'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mb-3">Quick Actions</p>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-2">
          {quickActions.map((action) => (
            <button
              key={action.label}
              onClick={() => navigate(action.path)}
              className={`flex flex-col items-center justify-center gap-2 h-20 border border-border font-black uppercase tracking-widest text-[9px] transition-all ${action.accent}`}
            >
              <action.icon className="h-5 w-5" />
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-4">
        <Card className="lg:col-span-4 rounded-none">
          <CardHeader className="border-b border-border bg-muted/20 pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="font-black uppercase tracking-widest text-sm">6-Month Cash Flow</CardTitle>
              <div className="flex items-center gap-4 text-[10px] font-black uppercase tracking-widest">
                <span className="flex items-center gap-1.5"><span className="h-2 w-4 bg-blue-500 inline-block" />Revenue</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-4 bg-red-500 inline-block" />Expenses</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {hasFlowData ? (
              <div className="h-[260px] w-full p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cashFlowData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorIn3" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorOut3" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.15} />
                    <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} fontWeight={700} />
                    <YAxis fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${currency}${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 0, fontSize: 12, fontWeight: 700 }}
                      formatter={(value: any, name: any) => [fmt(value, currency), name === 'in' ? 'Revenue' : 'Expenses']}
                    />
                    <Area type="monotone" dataKey="in" stroke="#2563eb" strokeWidth={2} fill="url(#colorIn3)" dot={{ fill: '#2563eb', r: 3 }} />
                    <Area type="monotone" dataKey="out" stroke="#ef4444" strokeWidth={2} fill="url(#colorOut3)" dot={{ fill: '#ef4444', r: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[260px] flex flex-col items-center justify-center gap-3 text-center border-t border-border">
                <BarChart3 className="h-10 w-10 text-muted-foreground/30" />
                <div>
                  <p className="text-sm font-bold text-muted-foreground">No transaction data yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Post invoices and bills to see your real cash flow</p>
                </div>
                <button onClick={() => navigate('/app/sales/invoices/new')} className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-primary border border-primary px-3 py-1.5 hover:bg-primary/10 transition-colors">
                  <Plus className="h-3 w-3" /> Create First Invoice
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 rounded-none">
          <CardHeader className="border-b border-border bg-muted/20 pb-4">
            <CardTitle className="font-black uppercase tracking-widest text-sm">P&amp;L Snapshot</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            {metrics.revenue === 0 && metrics.expenses === 0 ? (
              <div className="h-[200px] flex flex-col items-center justify-center gap-2 text-center">
                <Activity className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No P&amp;L data yet</p>
              </div>
            ) : (
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.15} />
                    <XAxis dataKey="name" fontSize={10} tickLine={false} axisLine={false} fontWeight={700} />
                    <YAxis fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 0, fontSize: 12, fontWeight: 700 }}
                      formatter={(value: any, _: any, props: any) => [fmt(value, currency), props.payload.name]}
                    />
                    <Bar dataKey="value" radius={0}>
                      {barData.map((entry, index) => (
                        <Cell key={index} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className={`mt-4 p-3 border-l-4 ${profitPositive ? 'border-primary bg-primary/5' : 'border-destructive bg-destructive/5'}`}>
              <p className={`text-[10px] font-black uppercase tracking-widest ${profitPositive ? 'text-primary' : 'text-destructive'}`}>
                {profitPositive ? '✓ Profitable' : '⚠ Loss Position'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {profitPositive
                  ? `Margins healthy. Net ${profitMargin}% of revenue.`
                  : 'Expenses exceed revenue. Review costs.'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="rounded-none">
          <CardHeader className="border-b border-border bg-muted/20 pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="font-black uppercase tracking-widest text-sm flex items-center gap-2">
                <Receipt className="h-4 w-4 text-green-500" /> Recent Invoices
              </CardTitle>
              <button onClick={() => navigate('/app/sales/invoices')} className="text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors flex items-center gap-1">
                View All <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {recentInvoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <Receipt className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No invoices yet</p>
                <button onClick={() => navigate('/app/sales/invoices/new')} className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-primary border border-primary px-3 py-1.5 hover:bg-primary/10 transition-colors">
                  <Plus className="h-3 w-3" /> New Invoice
                </button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {recentInvoices.map((inv) => {
                  const isOverdue = inv.status === 'OVERDUE'
                  return (
                    <div key={inv.invoice_number} onClick={() => navigate('/app/sales/invoices')} className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 cursor-pointer transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={`h-8 w-8 border flex items-center justify-center shrink-0 ${isOverdue ? 'border-destructive/50 bg-destructive/10' : 'border-green-500/30 bg-green-500/5'}`}>
                          {isOverdue ? <AlertTriangle className="h-3.5 w-3.5 text-destructive" /> : <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />}
                        </div>
                        <div>
                          <p className="font-mono font-bold text-xs">{inv.invoice_number}</p>
                          <p className="text-xs text-muted-foreground">{inv.customers?.display_name ?? '—'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-sm">{fmt(inv.grand_total, currency)}</p>
                        <p className={`text-[10px] font-black uppercase ${isOverdue ? 'text-destructive' : 'text-muted-foreground'}`}>
                          {isOverdue ? 'OVERDUE' : inv.invoice_date}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-none">
          <CardHeader className="border-b border-border bg-muted/20 pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="font-black uppercase tracking-widest text-sm flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-red-500" /> Bills Due Soon
              </CardTitle>
              <button onClick={() => navigate('/app/purchases/bills')} className="text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors flex items-center gap-1">
                View All <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {dueBills.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <CheckCircle2 className="h-8 w-8 text-green-500/50" />
                <p className="text-sm text-muted-foreground">All clear — no unpaid bills due.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {dueBills.map((bill) => {
                  const isOverdue = bill.due_date < today
                  const daysUntil = Math.round((new Date(bill.due_date).getTime() - new Date(today).getTime()) / 86400000)
                  return (
                    <div key={bill.bill_number} onClick={() => navigate('/app/purchases/bills')} className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 cursor-pointer transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={`h-8 w-8 border flex items-center justify-center shrink-0 ${isOverdue ? 'border-destructive/50 bg-destructive/10' : 'border-yellow-500/40 bg-yellow-500/5'}`}>
                          {isOverdue ? <AlertTriangle className="h-3.5 w-3.5 text-destructive" /> : <Clock className="h-3.5 w-3.5 text-yellow-600" />}
                        </div>
                        <div>
                          <p className="font-mono font-bold text-xs">{bill.bill_number}</p>
                          <p className="text-xs text-muted-foreground">{bill.vendors?.display_name ?? '—'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-sm">{fmt(bill.grand_total, currency)}</p>
                        <p className={`text-[10px] font-black uppercase ${isOverdue ? 'text-destructive' : 'text-yellow-600'}`}>
                          {isOverdue ? `${Math.abs(daysUntil)}d OVERDUE` : daysUntil === 0 ? 'DUE TODAY' : `in ${daysUntil}d`}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
