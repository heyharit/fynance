import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/LabelCard'
import { Calendar, AlertTriangle, CheckCircle, Clock } from 'lucide-react'

type DueItem = {
  label: string
  day: number
  type: 'GST' | 'TDS' | 'INCOME_TAX' | 'ROC'
  description: string
  recurring: boolean
}

const MONTHLY_DUES: DueItem[] = [
  { label: 'TDS Challan Deposit', day: 7, type: 'TDS', description: 'Deposit TDS deducted previous month to government account', recurring: true },
  { label: 'GSTR-1 (Monthly)', day: 11, type: 'GST', description: 'File outward supply return for previous month', recurring: true },
  { label: 'GSTR-3B', day: 20, type: 'GST', description: 'File summary return and pay GST for previous month', recurring: true },
]

const QUARTERLY_DUES = [
  { label: 'Form 26Q / 24Q Filing', months: [7, 10, 1, 5], day: 31, type: 'TDS' as const, description: 'File TDS return for the quarter', recurring: false },
  { label: 'CMP-08 (Composition)', months: [4, 7, 10, 1], day: 18, type: 'GST' as const, description: 'Quarterly statement for composition taxpayers', recurring: false },
  { label: 'GSTR-1 (Quarterly - IFF)', months: [4, 7, 10, 1], day: 13, type: 'GST' as const, description: 'Invoice Furnishing Facility for quarterly filers', recurring: false },
]

const ANNUAL_DUES = [
  { label: 'GSTR-9 / 9C', month: 12, day: 31, type: 'GST' as const, description: 'Annual GST return and audit certification' },
  { label: 'Form 16 Issue (Salary)', month: 6, day: 15, type: 'TDS' as const, description: 'Issue Form 16 to salaried employees' },
  { label: 'Form 16A Issue', month: 6, day: 15, type: 'TDS' as const, description: 'Issue Form 16A to non-salary deductees within 15 days of TDS return' },
  { label: 'Income Tax Return (ITR)', month: 7, day: 31, type: 'INCOME_TAX' as const, description: 'File Income Tax Return (extended if audit applicable)' },
  { label: 'Tax Audit Report (3CD)', month: 9, day: 30, type: 'INCOME_TAX' as const, description: 'File Tax Audit Report if turnover exceeds threshold' },
  { label: 'ROC Annual Filing', month: 11, day: 30, type: 'ROC' as const, description: 'Companies to file MGT-7, AOC-4 with Registrar of Companies' },
]

const TYPE_COLORS: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  GST: { bg: 'bg-blue-50 dark:bg-blue-950/30', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-200 dark:border-blue-800', dot: 'bg-blue-500' },
  TDS: { bg: 'bg-orange-50 dark:bg-orange-950/30', text: 'text-orange-700 dark:text-orange-300', border: 'border-orange-200 dark:border-orange-800', dot: 'bg-orange-500' },
  INCOME_TAX: { bg: 'bg-purple-50 dark:bg-purple-950/30', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-200 dark:border-purple-800', dot: 'bg-purple-500' },
  ROC: { bg: 'bg-green-50 dark:bg-green-950/30', text: 'text-green-700 dark:text-green-300', border: 'border-green-200 dark:border-green-800', dot: 'bg-green-500' },
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function ComplianceCalendar() {
  const now = new Date()
  const [selMonth, setSelMonth] = useState(now.getMonth())
  const [selYear, setSelYear] = useState(now.getFullYear())
  const today = now.getDate()
  const isCurrentMonth = selMonth === now.getMonth() && selYear === now.getFullYear()

  const displayMonth = selMonth + 1

  const monthItems: Array<DueItem & { isOverdue: boolean; isDueToday: boolean }> = [
    ...MONTHLY_DUES.map(d => ({
      ...d,
      isOverdue: isCurrentMonth && today > d.day,
      isDueToday: isCurrentMonth && today === d.day,
    })),
    ...QUARTERLY_DUES
      .filter(d => d.months.includes(displayMonth))
      .map(d => ({
        ...d, recurring: false,
        isOverdue: isCurrentMonth && today > d.day,
        isDueToday: isCurrentMonth && today === d.day,
      })),
    ...ANNUAL_DUES
      .filter(d => d.month === displayMonth)
      .map(d => ({
        ...d, recurring: false,
        isOverdue: isCurrentMonth && today > d.day,
        isDueToday: isCurrentMonth && today === d.day,
      })),
  ].sort((a, b) => a.day - b.day)

  const overdue = monthItems.filter(i => i.isOverdue).length
  const dueSoon = monthItems.filter(i => !i.isOverdue && !i.isDueToday && isCurrentMonth && (i.day - today) <= 7).length

  const prevMonth = () => { if (selMonth === 0) { setSelMonth(11); setSelYear(y => y - 1) } else setSelMonth(m => m - 1) }
  const nextMonth = () => { if (selMonth === 11) { setSelMonth(0); setSelYear(y => y + 1) } else setSelMonth(m => m + 1) }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-4xl font-black uppercase tracking-tighter">Compliance Calendar</h1>
        <p className="text-muted-foreground mt-2 font-mono text-sm">GST · TDS · Income Tax · ROC — All Due Dates in One View</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'This Month Dues', value: monthItems.length, color: 'border-t-primary', icon: Calendar },
          { label: 'Overdue', value: overdue, color: 'border-t-red-500', icon: AlertTriangle },
          { label: 'Due in 7 Days', value: dueSoon, color: 'border-t-yellow-500', icon: Clock },
          { label: 'Completed', value: monthItems.filter(i => i.isOverdue).length, color: 'border-t-green-500', icon: CheckCircle },
        ].map(s => (
          <Card key={s.label} className={`rounded-none border-t-4 ${s.color}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
                <s.icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-3xl font-black">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex gap-4 items-center flex-wrap">
        <button onClick={prevMonth} className="px-4 py-2 border border-border rounded-none font-bold hover:border-primary hover:text-primary transition-colors">← Prev</button>
        <h2 className="text-2xl font-black uppercase tracking-widest">{MONTH_NAMES[selMonth]} {selYear}</h2>
        <button onClick={nextMonth} className="px-4 py-2 border border-border rounded-none font-bold hover:border-primary hover:text-primary transition-colors">Next →</button>
        <div className="ml-auto flex gap-3 flex-wrap">
          {Object.entries(TYPE_COLORS).map(([type, c]) => (
            <span key={type} className="flex items-center gap-1 text-xs font-black">
              <span className={`w-2 h-2 rounded-full ${c.dot}`} /> {type.replace('_', ' ')}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {monthItems.length === 0 && (
          <div className="border border-dashed border-border rounded-none p-12 text-center">
            <CheckCircle className="h-10 w-10 text-green-500 mx-auto mb-3" />
            <p className="font-black text-lg">No compliance dues this month</p>
          </div>
        )}
        {monthItems.map((item, idx) => {
          const c = TYPE_COLORS[item.type]
          const daysLeft = isCurrentMonth ? item.day - today : null
          return (
            <div key={idx} className={`border rounded-none p-5 flex items-start gap-5 transition-all ${item.isDueToday ? 'border-2 border-primary shadow-lg' : item.isOverdue ? 'opacity-70 border border-red-200 dark:border-red-800' : `border ${c.border}`} ${item.isOverdue ? 'bg-red-50/30 dark:bg-red-950/10' : item.isDueToday ? 'bg-primary/5' : c.bg}`}>
              <div className={`text-center min-w-[56px] px-2 py-3 rounded-none border ${c.border} ${c.bg}`}>
                <p className={`text-2xl font-black leading-none ${c.text}`}>{item.day}</p>
                <p className={`text-[10px] font-black uppercase ${c.text}`}>{MONTH_NAMES[selMonth]}</p>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 border rounded-none ${c.border} ${c.text} ${c.bg}`}>{item.type.replace('_', ' ')}</span>
                  {item.isOverdue && <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 border border-red-400 text-red-600 bg-red-50 rounded-none">OVERDUE</span>}
                  {item.isDueToday && <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 border border-primary text-primary bg-primary/10 rounded-none">DUE TODAY</span>}
                  {!item.isOverdue && !item.isDueToday && daysLeft !== null && daysLeft <= 7 && daysLeft > 0 && (
                    <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 border border-yellow-500 text-yellow-600 bg-yellow-50 rounded-none">{daysLeft}D LEFT</span>
                  )}
                </div>
                <p className="font-black text-base">{item.label}</p>
                <p className="text-sm text-muted-foreground mt-1">{item.description}</p>
              </div>
            </div>
          )
        })}
      </div>

      <Card className="rounded-none">
        <CardHeader className="border-b border-border bg-muted/30">
          <CardTitle className="font-black uppercase tracking-widest text-sm">Annual Compliance Overview</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/20">
                  <th className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">Compliance</th>
                  <th className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">Type</th>
                  <th className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">Due Date</th>
                  <th className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ANNUAL_DUES.map((d, i) => {
                  const c = TYPE_COLORS[d.type]
                  return (
                    <tr key={i} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-bold">{d.label}</td>
                      <td className="px-4 py-3">
                        <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 border rounded-none ${c.border} ${c.text} ${c.bg}`}>{d.type.replace('_', ' ')}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-sm">{d.day} {MONTH_NAMES[d.month - 1]}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{d.description}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
