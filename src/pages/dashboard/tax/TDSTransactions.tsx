import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/LabelCard'
import { FileText, Plus, X, Printer } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useOrganization } from '@/hooks/useOrganization'
import { supabase } from '@/lib/supabase'

type Deductee = { id: string; name: string; pan: string; deductee_type: string }
type Transaction = {
  id: string
  deductee_id: string
  section: string
  payment_date: string
  payment_amount: number
  tds_rate: number
  tds_amount: number
  challan_number: string
  challan_date: string
  quarter: string
  financial_year: string
  remarks: string
  tds_deductees: { name: string; pan: string }
}

const SECTIONS = ['192', '194A', '194B', '194C', '194D', '194H', '194I', '194J', '194LA', '206C']
const SECTION_RATES: Record<string, number> = {
  '192': 0, '194A': 10, '194B': 30, '194C': 2, '194D': 5,
  '194H': 5, '194I': 10, '194J': 10, '194LA': 10, '206C': 1
}
const QUARTERS = ['Q1 (Apr-Jun)', 'Q2 (Jul-Sep)', 'Q3 (Oct-Dec)', 'Q4 (Jan-Mar)']
const FYS = ['2023-24', '2024-25', '2025-26', '2026-27']
const emptyForm = {
  deductee_id: '', section: '194J', payment_date: '', payment_amount: 0,
  tds_rate: 10, tds_amount: 0, challan_number: '', challan_date: '',
  quarter: 'Q1 (Apr-Jun)', financial_year: '2025-26', remarks: ''
}

export function TDSTransactions() {
  const { currentOrg } = useOrganization()
  const [txns, setTxns] = useState<Transaction[]>([])
  const [deductees, setDeductees] = useState<Deductee[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [printTxn, setPrintTxn] = useState<Transaction | null>(null)

  useEffect(() => { if (currentOrg) { fetchAll() } }, [currentOrg])

  const fetchAll = async () => {
    setLoading(true)
    const [{ data: t }, { data: d }] = await Promise.all([
      supabase.from('tds_transactions').select('*, tds_deductees(name, pan)')
        .eq('organization_id', currentOrg!.id).order('payment_date', { ascending: false }),
      supabase.from('tds_deductees').select('id, name, pan, deductee_type')
        .eq('organization_id', currentOrg!.id).order('name')
    ])
    if (t) setTxns(t as unknown as Transaction[])
    if (d) setDeductees(d as Deductee[])
    setLoading(false)
  }

  const handleSectionChange = (section: string) => {
    const rate = SECTION_RATES[section] ?? 10
    setForm(p => ({
      ...p, section, tds_rate: rate,
      tds_amount: parseFloat(((p.payment_amount * rate) / 100).toFixed(2))
    }))
  }

  const handleAmountChange = (amount: number) => {
    setForm(p => ({
      ...p, payment_amount: amount,
      tds_amount: parseFloat(((amount * p.tds_rate) / 100).toFixed(2))
    }))
  }

  const save = async () => {
    if (!form.deductee_id || !form.payment_date) return
    setSaving(true)
    const payload = { ...form, organization_id: currentOrg!.id }
    const { data } = await supabase.from('tds_transactions').insert([payload]).select('*, tds_deductees(name, pan)').single()
    if (data) setTxns(prev => [data as unknown as Transaction, ...prev])
    setForm(emptyForm); setShowForm(false); setSaving(false)
  }

  const currency = currentOrg?.currency ?? 'INR'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
  const totalTDS = txns.reduce((s, t) => s + (t.tds_amount || 0), 0)
  const totalPayments = txns.reduce((s, t) => s + (t.payment_amount || 0), 0)

  if (printTxn) {
    const org = currentOrg
    return (
      <div className="p-8 max-w-3xl mx-auto">
        <div className="mb-4 print:hidden">
          <Button onClick={() => setPrintTxn(null)} variant="outline" className="mr-2 rounded-none">← Back</Button>
          <Button onClick={() => window.print()} className="rounded-none bg-primary text-white">
            <Printer className="mr-2 h-4 w-4" /> Print Form 16A
          </Button>
        </div>
        <div className="border-2 border-black p-8 space-y-6 font-mono text-sm">
          <div className="text-center border-b-2 border-black pb-4">
            <h2 className="text-xl font-black uppercase">Form 16A</h2>
            <p className="text-xs mt-1">Certificate of Deduction of Tax at Source</p>
            <p className="text-xs">[Under Section 203 of the Income Tax Act, 1961]</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <p className="font-black text-xs uppercase border-b border-black pb-1">Deductor (Your Org)</p>
              <p><span className="font-bold">Name:</span> {org?.name}</p>
              <p><span className="font-bold">Quarter:</span> {printTxn.quarter}</p>
              <p><span className="font-bold">FY:</span> {printTxn.financial_year}</p>
            </div>
            <div className="space-y-2">
              <p className="font-black text-xs uppercase border-b border-black pb-1">Deductee</p>
              <p><span className="font-bold">Name:</span> {printTxn.tds_deductees?.name}</p>
              <p><span className="font-bold">PAN:</span> {printTxn.tds_deductees?.pan || 'PANNOTAVBL'}</p>
            </div>
          </div>
          <table className="w-full border border-black text-xs">
            <thead>
              <tr className="bg-gray-100">
                {['Section', 'Payment Date', 'Gross Amount', 'TDS Rate', 'TDS Deducted', 'Challan No.'].map(h => (
                  <th key={h} className="border border-black px-2 py-1 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black px-2 py-2">{printTxn.section}</td>
                <td className="border border-black px-2 py-2">{printTxn.payment_date}</td>
                <td className="border border-black px-2 py-2">₹{printTxn.payment_amount.toLocaleString('en-IN')}</td>
                <td className="border border-black px-2 py-2">{printTxn.tds_rate}%</td>
                <td className="border border-black px-2 py-2 font-bold">₹{printTxn.tds_amount.toLocaleString('en-IN')}</td>
                <td className="border border-black px-2 py-2">{printTxn.challan_number || '—'}</td>
              </tr>
            </tbody>
          </table>
          <div className="border-t-2 border-black pt-4 text-xs space-y-1">
            <p className="font-bold">DECLARATION</p>
            <p>I/We hereby certify that the tax has been deducted at source as per the provisions of the Income Tax Act, 1961 and paid to the credit of the Central Government.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
            <div className="border-t border-black pt-2 text-center text-xs">Signature of Deductor</div>
            <div className="border-t border-black pt-2 text-center text-xs">Date: {new Date().toLocaleDateString('en-IN')}</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">TDS Transactions</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">Tax Deducted at Source · Form 16A Generator</p>
        </div>
        <Button onClick={() => { setShowForm(!showForm); setForm(emptyForm) }}
          className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          {showForm ? <><X className="mr-2 h-4 w-4" />Cancel</> : <><Plus className="mr-2 h-4 w-4" />Record TDS</>}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Total Transactions', value: txns.length.toString(), color: 'border-t-primary' },
          { label: 'Total Payments', value: fmt(totalPayments), color: 'border-t-blue-500' },
          { label: 'Total TDS Deducted', value: fmt(totalTDS), color: 'border-t-orange-500' },
        ].map(s => (
          <Card key={s.label} className={`rounded-none border-t-4 ${s.color}`}>
            <CardContent className="p-6">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">{s.label}</p>
              <p className="text-2xl font-black">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {showForm && (
        <Card className="rounded-none border-2 border-primary">
          <CardHeader className="border-b border-border bg-primary/5">
            <CardTitle className="font-black uppercase tracking-widest text-sm text-primary">Record TDS Deduction</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4">
              <div className="col-span-2 md:col-span-1">
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Deductee *</label>
                <select value={form.deductee_id} onChange={e => setForm(p => ({ ...p, deductee_id: e.target.value }))}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                  <option value="">Select deductee...</option>
                  {deductees.map(d => <option key={d.id} value={d.id}>{d.name} {d.pan ? `(${d.pan})` : ''}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Section *</label>
                <select value={form.section} onChange={e => handleSectionChange(e.target.value)}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                  {SECTIONS.map(s => <option key={s} value={s}>Section {s}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Payment Date *</label>
                <input type="date" value={form.payment_date} onChange={e => setForm(p => ({ ...p, payment_date: e.target.value }))}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Gross Payment Amount (₹)</label>
                <input type="number" value={form.payment_amount} onChange={e => handleAmountChange(parseFloat(e.target.value) || 0)}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">TDS Rate (%)</label>
                <input type="number" value={form.tds_rate}
                  onChange={e => { const r = parseFloat(e.target.value) || 0; setForm(p => ({ ...p, tds_rate: r, tds_amount: parseFloat(((p.payment_amount * r) / 100).toFixed(2)) })) }}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">TDS Amount (₹) — Auto</label>
                <input type="number" value={form.tds_amount} onChange={e => setForm(p => ({ ...p, tds_amount: parseFloat(e.target.value) || 0 }))}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-bold" />
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Quarter</label>
                <select value={form.quarter} onChange={e => setForm(p => ({ ...p, quarter: e.target.value }))}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                  {QUARTERS.map(q => <option key={q} value={q}>{q}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Financial Year</label>
                <select value={form.financial_year} onChange={e => setForm(p => ({ ...p, financial_year: e.target.value }))}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                  {FYS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Challan Number</label>
                <input value={form.challan_number} onChange={e => setForm(p => ({ ...p, challan_number: e.target.value }))}
                  placeholder="BSR Code + Challan No." className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <Button onClick={save} disabled={saving || !form.deductee_id || !form.payment_date}
                className="px-6 py-2 rounded-none bg-primary text-white font-bold uppercase tracking-widest">
                {saving ? 'Saving...' : 'Record TDS'}
              </Button>
              <Button onClick={() => setShowForm(false)} variant="outline" className="px-6 py-2 rounded-none font-bold uppercase tracking-widest">Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-none">
        <CardHeader className="border-b border-border bg-muted/30">
          <CardTitle className="font-black uppercase tracking-widest text-sm flex items-center gap-2">
            <FileText className="h-4 w-4" /> TDS Register ({txns.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/20">
                  {['Deductee', 'PAN', 'Section', 'Payment Date', 'Gross Amt', 'TDS Rate', 'TDS Deducted', 'Quarter', 'FY', 'Form 16A'].map(h => (
                    <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading && <tr><td colSpan={10} className="px-4 py-12 text-center text-muted-foreground">Loading...</td></tr>}
                {!loading && txns.length === 0 && (
                  <tr><td colSpan={10} className="px-4 py-12 text-center">
                    <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="font-bold text-muted-foreground">No TDS transactions yet.</p>
                  </td></tr>
                )}
                {txns.map(t => (
                  <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-bold">{t.tds_deductees?.name || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{t.tds_deductees?.pan || '—'}</td>
                    <td className="px-4 py-3"><span className="px-2 py-1 bg-primary/10 text-primary text-xs font-black rounded-none border border-primary/20">{t.section}</span></td>
                    <td className="px-4 py-3 text-muted-foreground">{t.payment_date}</td>
                    <td className="px-4 py-3 font-mono">{fmt(t.payment_amount)}</td>
                    <td className="px-4 py-3 text-center font-mono">{t.tds_rate}%</td>
                    <td className="px-4 py-3 font-mono font-bold text-orange-600">{fmt(t.tds_amount)}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{t.quarter?.split(' ')[0]}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{t.financial_year}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => setPrintTxn(t)}
                        className="flex items-center gap-1 px-2 py-1 text-xs font-bold border border-border hover:border-primary hover:text-primary transition-colors rounded-none">
                        <Printer className="h-3 w-3" /> Generate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
