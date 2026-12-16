import { useEffect, useState, useMemo, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import {
  Plus, Trash2, ArrowDownCircle, ArrowUpCircle, RefreshCw,
  Wallet, ReceiptText, Hash
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────
type EntryType = 'RECEIPT' | 'PAYMENT' | 'CONTRA'

type PaymentEntry = {
  id: string
  entry_number: string
  entry_date: string
  entry_type: EntryType
  party_id: string | null
  party_name: string | null
  account_id: string
  account_name: string
  from_account_id: string | null
  to_account_id: string | null
  amount: number
  payment_mode: string
  reference_number: string | null
  narration: string | null
  created_at: string
}

type Party = { id: string; display_name: string }
type Account = { id: string; name: string; type: string; code: string }

const TABS: EntryType[] = ['RECEIPT', 'PAYMENT', 'CONTRA']
const PAYMENT_MODES = ['CASH', 'CHEQUE', 'NEFT', 'RTGS', 'UPI', 'OTHER']

const TYPE_BADGE: Record<EntryType, string> = {
  RECEIPT: 'border-green-500 text-green-700 bg-green-50 dark:bg-green-900/30',
  PAYMENT: 'border-red-500 text-red-700 bg-red-50 dark:bg-red-900/30',
  CONTRA:  'border-blue-500 text-blue-700 bg-blue-50 dark:bg-blue-900/30',
}

const PREFIX: Record<EntryType, string> = {
  RECEIPT: 'RV',
  PAYMENT: 'PV',
  CONTRA:  'CT',
}

const EMPTY_FORM = {
  entry_number: '',
  entry_date: new Date().toISOString().split('T')[0],
  party_id: '',
  account_id: '',
  from_account_id: '',
  to_account_id: '',
  amount: '',
  payment_mode: 'CASH',
  reference_number: '',
  narration: '',
}

// ─── Component ────────────────────────────────────────────────────────────────
export function PaymentVouchers() {
  const { currentOrg } = useOrganization()

  const [entries, setEntries] = useState<PaymentEntry[]>([])
  const [customers, setCustomers] = useState<Party[]>([])
  const [vendors, setVendors] = useState<Party[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)

  const [activeTab, setActiveTab] = useState<EntryType>('RECEIPT')
  const [showForm, setShowForm] = useState(false)
  const [formType, setFormType] = useState<EntryType>('RECEIPT')
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Vendor quick-add
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [newVendorPhone, setNewVendorPhone] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)

  // Customer quick-add
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    if (!currentOrg) return
    setLoading(true)
    const [{ data: entriesData }, { data: custData }, { data: vendData }, { data: accData }] =
      await Promise.all([
        supabase.from('payment_entries').select('*')
          .eq('organization_id', currentOrg.id)
          .order('created_at', { ascending: false }),
        supabase.from('customers').select('id, display_name').eq('organization_id', currentOrg.id).order('display_name'),
        supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id).order('display_name'),
        supabase.from('accounts').select('id, name, type, code')
          .eq('organization_id', currentOrg.id)
          .in('type', ['ASSET']),
      ])
    if (entriesData) setEntries(entriesData as PaymentEntry[])
    if (custData) setCustomers(custData as Party[])
    if (vendData) setVendors(vendData as Party[])
    if (accData) setAccounts(accData as Account[])
    setLoading(false)
  }, [currentOrg])

  useEffect(() => { fetchAll() }, [fetchAll])

  // ── Auto-number ────────────────────────────────────────────────────────────
  const nextNumber = (type: EntryType) => {
    const prefix = PREFIX[type]
    const same = entries.filter(e => e.entry_type === type)
    const n = same.length + 1
    return `${prefix}-${String(n).padStart(3, '0')}`
  }

  // ── Quick-add vendor ───────────────────────────────────────────────────────
  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase
      .from('vendors')
      .insert({ organization_id: currentOrg.id, display_name: newVendorName.trim(), phone: newVendorPhone.trim() || null })
      .select('id, display_name')
      .single()
    if (error) { toast('Failed to add vendor: ' + error.message, 'error') }
    else {
      setVendors(prev => [...prev, data])
      setForm(p => ({ ...p, party_id: data.id }))
      setNewVendorName('')
      setShowNewVendor(false)
      toast('Vendor added!', 'success')
    }
    setSavingVendor(false)
  }

  // ── Quick-add customer ─────────────────────────────────────────────────────
  const handleAddCustomer = async () => {
    if (!currentOrg || !newCustomerName.trim()) return
    setSavingCustomer(true)
    const { data, error } = await supabase
      .from('customers')
      .insert({ organization_id: currentOrg.id, display_name: newCustomerName.trim(), phone: newCustomerPhone.trim() || null })
      .select('id, display_name')
      .single()
    if (error) { toast('Failed to add customer: ' + error.message, 'error') }
    else {
      setCustomers(prev => [...prev, data])
      setForm(p => ({ ...p, party_id: data.id }))
      setNewCustomerName('')
      setShowNewCustomer(false)
      toast('Customer added!', 'success')
    }
    setSavingCustomer(false)
  }

  // ── Open form ──────────────────────────────────────────────────────────────
  const openForm = (type: EntryType) => {
    setFormType(type)
    setForm({ ...EMPTY_FORM, entry_number: nextNumber(type), entry_date: new Date().toISOString().split('T')[0] })
    setShowForm(true)
  }

  // ── Save ───────────────────────────────────────────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg) return
    if (!form.amount || Number(form.amount) <= 0) { toast('Enter a valid amount', 'error'); return }
    if (formType !== 'CONTRA' && !form.account_id) { toast('Select an account', 'error'); return }
    if (formType === 'CONTRA' && (!form.from_account_id || !form.to_account_id)) {
      toast('Select both From and To accounts', 'error'); return
    }

    setSaving(true)
    const payload: Record<string, unknown> = {
      organization_id: currentOrg.id,
      entry_number: form.entry_number,
      entry_date: form.entry_date,
      entry_type: formType,
      amount: Number(form.amount),
      payment_mode: form.payment_mode,
      reference_number: form.reference_number || null,
      narration: form.narration || null,
      party_id: null,
      account_id: null,
      from_account_id: null,
      to_account_id: null,
    }

    if (formType === 'RECEIPT') {
      payload.party_id = form.party_id || null
      payload.account_id = form.account_id
    } else if (formType === 'PAYMENT') {
      payload.party_id = form.party_id || null
      payload.account_id = form.account_id
    } else {
      payload.from_account_id = form.from_account_id
      payload.to_account_id = form.to_account_id
    }

    const { error } = await supabase.from('payment_entries').insert(payload)
    if (error) { toast('Failed to save entry: ' + error.message, 'error') }
    else { toast('Entry saved!', 'success'); setShowForm(false); fetchAll() }
    setSaving(false)
  }

  // ── Delete ─────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('payment_entries').delete().eq('id', deleteId)
    if (error) { toast('Failed to delete entry', 'error') }
    else { toast('Entry deleted', 'success'); setEntries(prev => prev.filter(e => e.id !== deleteId)) }
    setDeleteId(null)
    setDeleting(false)
  }

  // ── Filtered list for tab ──────────────────────────────────────────────────
  const tabEntries = useMemo(() => entries.filter(e => e.entry_type === activeTab), [entries, activeTab])
  const tabTotal = useMemo(() => tabEntries.reduce((s, e) => s + e.amount, 0), [tabEntries])

  const currency = currentOrg?.currency ?? 'INR'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  // ── Helpers ────────────────────────────────────────────────────────────────
  const acctName = (id: string | null) => accounts.find(a => a.id === id)?.name ?? '—'

  const modalTitle =
    formType === 'RECEIPT' ? 'NEW RECEIPT VOUCHER' :
    formType === 'PAYMENT' ? 'NEW PAYMENT VOUCHER' : 'NEW CONTRA ENTRY'

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Payment Vouchers</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">
            {entries.length} entries · {fmt(entries.reduce((s, e) => s + e.amount, 0))} total
          </p>
        </div>
        <Button
          onClick={() => openForm(activeTab)}
          className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white"
        >
          <Plus className="mr-2 h-4 w-4" />
          Add {activeTab}
        </Button>
      </div>

      {/* ── Tabs ────────────────────────────────────────────────────────────── */}
      <div className="flex border border-border divide-x divide-border rounded-none">
        {TABS.map(tab => {
          const count = entries.filter(e => e.entry_type === tab).length
          return (
            <button
              key={tab}
              onClick={() => { setActiveTab(tab) }}
              className={`flex-1 px-6 py-3 text-xs font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2
                ${activeTab === tab ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}
            >
              {tab === 'RECEIPT' && <ArrowDownCircle className="h-3.5 w-3.5" />}
              {tab === 'PAYMENT' && <ArrowUpCircle className="h-3.5 w-3.5" />}
              {tab === 'CONTRA' && <RefreshCw className="h-3.5 w-3.5" />}
              {tab}
              <span className={`ml-1 px-1.5 py-0.5 text-[10px] font-black rounded-none border
                ${activeTab === tab ? 'border-background/40 bg-background/20 text-background' : 'border-border bg-muted text-muted-foreground'}`}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── Stat Cards ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { label: 'Total Entries', value: String(tabEntries.length), icon: ReceiptText, color: 'border-t-primary' },
          { label: 'Total Amount',  value: fmt(tabTotal),              icon: Wallet,       color: activeTab === 'RECEIPT' ? 'border-t-green-500' : activeTab === 'PAYMENT' ? 'border-t-red-500' : 'border-t-blue-500' },
        ].map(s => (
          <div key={s.label} className={`border border-border border-t-4 ${s.color} p-5 bg-background`}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
              <s.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-black">{s.value}</p>
          </div>
        ))}
      </div>

      {/* ── Table ───────────────────────────────────────────────────────────── */}
      {loading ? (
        <TableSkeleton rows={5} cols={8} />
      ) : tabEntries.length === 0 ? (
        <div className="border border-dashed border-border rounded-none p-16 text-center space-y-4">
          <ReceiptText className="h-12 w-12 text-muted-foreground/40 mx-auto" />
          <div>
            <p className="font-black text-lg">No {activeTab.toLowerCase()} entries yet</p>
            <p className="text-muted-foreground text-sm mt-1">Click "Add {activeTab}" to record the first entry.</p>
          </div>
          <Button onClick={() => openForm(activeTab)} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest">
            <Plus className="mr-2 h-4 w-4" /> Add {activeTab}
          </Button>
        </div>
      ) : (
        <div className="border border-border rounded-none overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {['Entry #', 'Date', 'Type', 'Party', 'Account', 'Mode', 'Amount', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tabEntries.map(e => (
                <tr key={e.id} className="hover:bg-muted/30 transition-colors group">
                  <td className="px-4 py-3 font-mono font-bold text-primary">{e.entry_number}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{e.entry_date}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block border text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-none ${TYPE_BADGE[e.entry_type]}`}>
                      {e.entry_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {e.entry_type === 'CONTRA'
                      ? <span className="text-muted-foreground text-xs">{acctName(e.from_account_id)} → {acctName(e.to_account_id)}</span>
                      : (e.party_name || <span className="text-muted-foreground italic">—</span>)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {e.entry_type === 'CONTRA' ? '—' : acctName(e.account_id)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-[10px] font-black uppercase tracking-widest bg-muted border border-border px-1.5 py-0.5 rounded-none">
                      {e.payment_mode}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold">{fmt(e.amount)}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setDeleteId(e.id)}
                      className="text-muted-foreground hover:text-red-500 transition-colors p-1"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/20">
                <td colSpan={6} className="px-4 py-3 text-xs font-black uppercase tracking-widest text-muted-foreground">
                  {tabEntries.length} {tabEntries.length === 1 ? 'entry' : 'entries'}
                </td>
                <td className="px-4 py-3 font-mono font-black">{fmt(tabTotal)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* ── Modal: Add Entry ─────────────────────────────────────────────────── */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title={modalTitle} size="lg">
        <form onSubmit={handleSave} className="space-y-5">

          {/* Row 1: Entry number + Date */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">
                <Hash className="inline h-3 w-3 mr-1" />Entry Number
              </label>
              <input
                value={form.entry_number}
                onChange={e => setForm(p => ({ ...p, entry_number: e.target.value }))}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono"
                required
              />
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Entry Date</label>
              <input
                type="date"
                value={form.entry_date}
                onChange={e => setForm(p => ({ ...p, entry_date: e.target.value }))}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
                required
              />
            </div>
          </div>

          {/* Party (RECEIPT → Customer, PAYMENT → Vendor, CONTRA → two accounts) */}
          {formType === 'RECEIPT' && (
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Customer</label>
              <select
                value={form.party_id}
                onChange={e => setForm(p => ({ ...p, party_id: e.target.value }))}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
              >
                <option value="">— Select Customer —</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.display_name}</option>)}
              </select>
              {!showNewCustomer ? (
                <button type="button" onClick={() => setShowNewCustomer(true)}
                  className="mt-1 text-xs text-primary font-bold hover:underline flex items-center gap-1">
                  <Plus className="h-3 w-3" /> Add new customer
                </button>
              ) : (
                <div className="mt-2 flex gap-2 items-center">
                  <input
                    autoFocus
                    value={newCustomerName}
                    onChange={e => setNewCustomerName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomer() } }}
                    placeholder="Name *"
                    className="flex-1 border border-primary bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <input
                    value={newCustomerPhone}
                    onChange={e => setNewCustomerPhone(e.target.value)}
                    placeholder="Phone"
                    className="w-24 border border-border bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <button type="button" onClick={handleAddCustomer} disabled={savingCustomer || !newCustomerName.trim()}
                    className="px-3 py-1 text-xs bg-primary text-white font-bold rounded-none disabled:opacity-50">
                    {savingCustomer ? '...' : 'Save'}
                  </button>
                  <button type="button" onClick={() => { setShowNewCustomer(false); setNewCustomerName(''); setNewCustomerPhone('') }}
                    className="px-2 py-1 text-xs border border-border font-bold rounded-none">
                    ✕
                  </button>
                </div>
              )}
            </div>
          )}

          {formType === 'PAYMENT' && (
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Vendor</label>
              <select
                value={form.party_id}
                onChange={e => setForm(p => ({ ...p, party_id: e.target.value }))}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
              >
                <option value="">— Select Vendor —</option>
                {vendors.map(v => <option key={v.id} value={v.id}>{v.display_name}</option>)}
              </select>
              {!showNewVendor ? (
                <button type="button" onClick={() => setShowNewVendor(true)}
                  className="mt-1 text-xs text-primary font-bold hover:underline flex items-center gap-1">
                  <Plus className="h-3 w-3" /> Add new vendor
                </button>
              ) : (
                <div className="mt-2 flex gap-2 items-center">
                  <input
                    autoFocus
                    value={newVendorName}
                    onChange={e => setNewVendorName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddVendor() } }}
                    placeholder="Name *"
                    className="flex-1 border border-primary bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <input
                    value={newVendorPhone}
                    onChange={e => setNewVendorPhone(e.target.value)}
                    placeholder="Phone"
                    className="w-24 border border-border bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <button type="button" onClick={handleAddVendor} disabled={savingVendor || !newVendorName.trim()}
                    className="px-3 py-1 text-xs bg-primary text-white font-bold rounded-none disabled:opacity-50">
                    {savingVendor ? '...' : 'Save'}
                  </button>
                  <button type="button" onClick={() => { setShowNewVendor(false); setNewVendorName(''); setNewVendorPhone('') }}
                    className="px-2 py-1 text-xs border border-border font-bold rounded-none">
                    ✕
                  </button>
                </div>
              )}
            </div>
          )}

          {formType === 'CONTRA' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">From Account</label>
                <select
                  value={form.from_account_id}
                  onChange={e => setForm(p => ({ ...p, from_account_id: e.target.value }))}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
                  required
                >
                  <option value="">— Select Account —</option>
                  {accounts.map(a => <option key={a.id} value={a.id}>{a.code} – {a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">To Account</label>
                <select
                  value={form.to_account_id}
                  onChange={e => setForm(p => ({ ...p, to_account_id: e.target.value }))}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
                  required
                >
                  <option value="">— Select Account —</option>
                  {accounts.map(a => <option key={a.id} value={a.id}>{a.code} – {a.name}</option>)}
                </select>
              </div>
            </div>
          )}

          {/* Account (non-contra) */}
          {formType !== 'CONTRA' && (
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Bank / Cash Account</label>
              <select
                value={form.account_id}
                onChange={e => setForm(p => ({ ...p, account_id: e.target.value }))}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
                required
              >
                <option value="">— Select Account —</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.code} – {a.name}</option>)}
              </select>
            </div>
          )}

          {/* Row: Amount + Mode */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Amount</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                placeholder="0.00"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono"
                required
              />
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Payment Mode</label>
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_MODES.map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setForm(p => ({ ...p, payment_mode: mode }))}
                    className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-widest border rounded-none transition-colors
                      ${form.payment_mode === mode
                        ? 'bg-foreground text-background border-foreground'
                        : 'bg-background text-muted-foreground border-border hover:border-foreground hover:text-foreground'}`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Reference + Narration */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Reference Number</label>
              <input
                value={form.reference_number}
                onChange={e => setForm(p => ({ ...p, reference_number: e.target.value }))}
                placeholder="Cheque / UTR number"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Narration / Notes</label>
              <input
                value={form.narration}
                onChange={e => setForm(p => ({ ...p, narration: e.target.value }))}
                placeholder="Brief description"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2 border-t border-border">
            <Button
              type="submit"
              disabled={saving}
              className="rounded-none bg-primary text-white font-bold uppercase tracking-widest px-6"
            >
              {saving ? 'Saving…' : 'Save Entry'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
              className="rounded-none font-bold uppercase tracking-widest px-6"
            >
              Cancel
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Confirm Delete ────────────────────────────────────────────────────── */}
      <ConfirmDialog
        open={!!deleteId}
        title="DELETE ENTRY"
        message="This entry will be permanently deleted. This action cannot be undone."
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        cancelLabel="Cancel"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}
