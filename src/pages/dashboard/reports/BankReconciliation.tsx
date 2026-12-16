import { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { toast } from '@/components/ui/Toast'
import { Button } from '@/components/ui/Button'
import { BarChart3, Upload, RefreshCw, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'

type Account = { id: string; name: string; type: string }

type BookEntry = {
  id: string
  entry_number: string
  entry_date: string
  narration: string | null
  payment_mode: string
  amount: number
  type: string
  reconciled?: boolean
}

type BankRow = {
  date: string
  description: string
  debit: number
  credit: number
  balance: number
  matched?: boolean
}

export function BankReconciliation() {
  const { currentOrg } = useOrganization()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [selectedAccountId, setSelectedAccountId] = useState('')
  const [month, setMonth] = useState(() => { const d = new Date(); return String(d.getMonth() + 1).padStart(2, '0') })
  const [year, setYear] = useState(() => String(new Date().getFullYear()))
  const [bookEntries, setBookEntries] = useState<BookEntry[]>([])
  const [bankRows, setBankRows] = useState<BankRow[]>([])
  const [reconciledIds, setReconciledIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [reconciled, setReconciled] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!currentOrg) return
    supabase.from('accounts').select('id, name, type').eq('organization_id', currentOrg.id)
      .in('type', ['ASSET', 'BANK', 'CASH']).then(({ data }) => { if (data) setAccounts(data as Account[]) })
  }, [currentOrg])

  useEffect(() => {
    if (selectedAccountId && currentOrg) fetchBookEntries()
  }, [selectedAccountId, month, year, currentOrg])

  const fetchBookEntries = async () => {
    if (!currentOrg || !selectedAccountId) return
    setLoading(true)
    const firstDay = `${year}-${month}-01`
    const lastDay = new Date(Number(year), Number(month), 0).toISOString().split('T')[0]
    const { data, error } = await supabase
      .from('payment_entries')
      .select('id, entry_number, entry_date, narration, payment_mode, amount, type')
      .eq('organization_id', currentOrg.id)
      .eq('account_id', selectedAccountId)
      .eq('status', 'POSTED')
      .gte('entry_date', firstDay)
      .lte('entry_date', lastDay)
      .order('entry_date', { ascending: true })
    if (error) toast('Failed to load entries', 'error')
    else setBookEntries((data ?? []) as BookEntry[])
    setLoading(false)
    setReconciled(false)
    setReconciledIds(new Set())
  }

  const parseCSV = (text: string): BankRow[] => {
    const lines = text.trim().split('\n').filter(l => l.trim())
    if (lines.length < 2) { toast('CSV must have a header and data rows', 'error'); return [] }
    // Try to auto-detect columns: Date, Description/Narration, Debit, Credit, Balance
    const header = lines[0].split(',').map(h => h.replace(/"/g, '').trim().toLowerCase())
    const dateIdx = header.findIndex(h => h.includes('date'))
    const descIdx = header.findIndex(h => h.includes('desc') || h.includes('narr') || h.includes('particular'))
    const debitIdx = header.findIndex(h => h.includes('debit') || h.includes('withdrawal'))
    const creditIdx = header.findIndex(h => h.includes('credit') || h.includes('deposit'))
    const balIdx = header.findIndex(h => h.includes('balance') || h.includes('bal'))
    if (dateIdx === -1) { toast('CSV must have a Date column', 'error'); return [] }

    return lines.slice(1).map(line => {
      const cols = line.split(',').map(c => c.replace(/"/g, '').trim())
      return {
        date: cols[dateIdx] ?? '',
        description: descIdx >= 0 ? cols[descIdx] : '',
        debit: debitIdx >= 0 ? parseFloat(cols[debitIdx] || '0') || 0 : 0,
        credit: creditIdx >= 0 ? parseFloat(cols[creditIdx] || '0') || 0 : 0,
        balance: balIdx >= 0 ? parseFloat(cols[balIdx] || '0') || 0 : 0,
      }
    }).filter(r => r.date)
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => {
      const text = ev.target?.result as string
      const rows = parseCSV(text)
      setBankRows(rows)
      setReconciled(false)
      setReconciledIds(new Set())
      if (rows.length) toast(`Loaded ${rows.length} bank statement rows`, 'success')
    }
    reader.readAsText(file)
  }

  const runReconciliation = () => {
    if (!bookEntries.length || !bankRows.length) {
      toast('Need both book entries and bank statement to reconcile', 'error'); return
    }
    const matched = new Set<string>()
    const updatedBank = bankRows.map(row => {
      // Match: same amount (credit/debit) on same or nearby date
      const found = bookEntries.find(b => {
        const amountMatch = (b.type === 'RECEIPT' && Math.abs(b.amount - row.credit) < 1) ||
                            (b.type === 'PAYMENT' && Math.abs(b.amount - row.debit) < 1) ||
                            Math.abs(b.amount - row.credit) < 1 || Math.abs(b.amount - row.debit) < 1
        return amountMatch && !matched.has(b.id)
      })
      if (found) { matched.add(found.id); return { ...row, matched: true } }
      return { ...row, matched: false }
    })
    setBankRows(updatedBank)
    setReconciledIds(matched)
    setReconciled(true)
    toast(`Reconciled: ${matched.size} matched, ${bookEntries.length - matched.size} unmatched in books, ${updatedBank.filter(r => !r.matched).length} unmatched in statement`, 'info')
  }

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => n ? `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'

  const bookTotal = bookEntries.reduce((s, e) => s + (e.type === 'RECEIPT' ? e.amount : -e.amount), 0)
  const bankTotal = bankRows.reduce((s, r) => s + r.credit - r.debit, 0)
  const difference = bookTotal - bankTotal

  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
  const YEARS = ['2023','2024','2025','2026']

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
          <BarChart3 className="h-8 w-8" />Bank Reconciliation
        </h1>
        <p className="text-muted-foreground mt-1 font-mono text-sm">Match your books with your bank statement</p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-4 items-end p-4 border border-border bg-muted/10">
        <div>
          <label className="block text-xs font-black uppercase tracking-widest mb-1">Account</label>
          <select value={selectedAccountId} onChange={e => setSelectedAccountId(e.target.value)}
            className="border-2 border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary min-w-[200px]">
            <option value="">Select bank/cash account...</option>
            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-black uppercase tracking-widest mb-1">Month</label>
          <select value={month} onChange={e => setMonth(e.target.value)}
            className="border-2 border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
            {MONTHS.map((m, i) => <option key={m} value={String(i+1).padStart(2,'0')}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-black uppercase tracking-widest mb-1">Year</label>
          <select value={year} onChange={e => setYear(e.target.value)}
            className="border-2 border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <Button onClick={fetchBookEntries} disabled={!selectedAccountId} variant="outline"
          className="rounded-none font-black uppercase tracking-widest gap-2">
          <RefreshCw className="h-4 w-4" />Reload
        </Button>
      </div>

      {/* Summary bar */}
      {reconciled && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border border-border border-t-4 border-t-blue-500 p-4">
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-1">Book Balance</p>
            <p className="text-xl font-black tabular-nums">{fmt(Math.abs(bookTotal))}</p>
          </div>
          <div className="border border-border border-t-4 border-t-orange-500 p-4">
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-1">Bank Statement</p>
            <p className="text-xl font-black tabular-nums">{fmt(Math.abs(bankTotal))}</p>
          </div>
          <div className={`border border-t-4 p-4 ${Math.abs(difference) < 0.01 ? 'border-green-500 bg-green-50 dark:bg-green-950/30' : 'border-red-500 bg-red-50 dark:bg-red-950/30'}`}>
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-1">Difference</p>
            <p className={`text-xl font-black tabular-nums ${Math.abs(difference) < 0.01 ? 'text-green-600' : 'text-red-600'}`}>
              {Math.abs(difference) < 0.01 ? '✓ Reconciled!' : fmt(Math.abs(difference))}
            </p>
          </div>
        </div>
      )}

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT: Book Entries */}
        <div className="border border-border">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-blue-50 dark:bg-blue-950/30">
            <span className="font-black uppercase tracking-widest text-sm text-blue-700 dark:text-blue-300">
              Book Entries ({bookEntries.length})
            </span>
            {reconciled && <span className="text-xs font-bold text-blue-600">{reconciledIds.size} matched</span>}
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground font-mono">Loading entries…</div>
          ) : !selectedAccountId ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Select an account to load entries</div>
          ) : bookEntries.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No payment entries found for this period</div>
          ) : (
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto sleek-scrollbar">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background">
                  <tr className="border-b border-border">
                    {['', 'Entry #', 'Date', 'Mode', 'Amount'].map(h => (
                      <th key={h} className="text-left px-3 py-2 font-black text-xs uppercase tracking-widest">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {bookEntries.map(e => {
                    const isMatched = reconciledIds.has(e.id)
                    return (
                      <tr key={e.id} className={`hover:bg-muted/30 transition-colors ${isMatched ? 'bg-green-50 dark:bg-green-950/20' : reconciled ? 'bg-red-50 dark:bg-red-950/20' : ''}`}>
                        <td className="px-3 py-2">
                          {reconciled && (isMatched
                            ? <CheckCircle2 className="h-4 w-4 text-green-500" />
                            : <XCircle className="h-4 w-4 text-red-400" />
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs font-bold">{e.entry_number}</td>
                        <td className="px-3 py-2 text-xs text-muted-foreground tabular-nums">{e.entry_date}</td>
                        <td className="px-3 py-2 text-xs">{e.payment_mode}</td>
                        <td className="px-3 py-2 font-mono text-xs text-right font-bold">{fmt(e.amount)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* RIGHT: Bank Statement */}
        <div className="border border-border">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-orange-50 dark:bg-orange-950/30">
            <span className="font-black uppercase tracking-widest text-sm text-orange-700 dark:text-orange-300">
              Bank Statement ({bankRows.length})
            </span>
            <label className="cursor-pointer">
              <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
              <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-orange-600 hover:text-orange-800 transition-colors border border-orange-400 px-3 py-1.5">
                <Upload className="h-3.5 w-3.5" />Upload CSV
              </span>
            </label>
          </div>
          {bankRows.length === 0 ? (
            <div className="p-12 flex flex-col items-center gap-4 text-center">
              <Upload className="h-10 w-10 text-muted-foreground/30" />
              <div>
                <p className="font-black uppercase tracking-widest text-sm">Upload Bank Statement</p>
                <p className="text-xs text-muted-foreground mt-1">CSV with columns: Date, Description, Debit, Credit, Balance</p>
              </div>
              <label className="cursor-pointer">
                <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-widest border-2 border-border px-4 py-2 hover:border-primary hover:text-primary transition-colors">
                  <Upload className="h-4 w-4" />Choose CSV File
                </span>
              </label>
              <p className="text-[10px] text-muted-foreground">Or download a statement from your bank's internet banking portal</p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto sleek-scrollbar">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background">
                  <tr className="border-b border-border">
                    {['', 'Date', 'Description', 'Debit', 'Credit'].map(h => (
                      <th key={h} className="text-left px-3 py-2 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {bankRows.map((row, i) => (
                    <tr key={i} className={`hover:bg-muted/30 transition-colors ${
                      reconciled ? (row.matched ? 'bg-green-50 dark:bg-green-950/20' : 'bg-red-50 dark:bg-red-950/20') : ''
                    }`}>
                      <td className="px-3 py-2">
                        {reconciled && (row.matched
                          ? <CheckCircle2 className="h-4 w-4 text-green-500" />
                          : <AlertTriangle className="h-4 w-4 text-yellow-500" />
                        )}
                      </td>
                      <td className="px-3 py-2 text-xs tabular-nums text-muted-foreground">{row.date}</td>
                      <td className="px-3 py-2 text-xs max-w-[150px] truncate" title={row.description}>{row.description}</td>
                      <td className="px-3 py-2 font-mono text-xs text-red-600 tabular-nums">{row.debit ? fmt(row.debit) : '—'}</td>
                      <td className="px-3 py-2 font-mono text-xs text-green-600 tabular-nums">{row.credit ? fmt(row.credit) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Reconcile Button */}
      {bookEntries.length > 0 && bankRows.length > 0 && (
        <div className="flex justify-center pt-2">
          <Button onClick={runReconciliation}
            className="h-14 px-12 rounded-none bg-primary text-white font-black uppercase tracking-widest text-sm gap-3">
            <BarChart3 className="h-5 w-5" />
            {reconciled ? 'Re-Reconcile' : 'Run Reconciliation'}
          </Button>
        </div>
      )}
    </div>
  )
}
