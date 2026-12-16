import { useEffect, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Search, Wallet, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Trash2, Plus } from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────
type Customer = { id: string; display_name: string }
type Vendor   = { id: string; display_name: string }
type Account  = { id: string; name: string; type: string }

type PaymentEntry = {
  id: string
  entry_number: string
  entry_date: string
  type: 'RECEIPT' | 'PAYMENT' | 'CONTRA'
  party_type: 'CUSTOMER' | 'VENDOR' | null
  party_id: string | null
  account_id: string | null
  contra_account_id: string | null
  amount: number
  payment_mode: string
  reference_number: string | null
  narration: string | null
  status: string
}

const TYPE_STYLES = {
  RECEIPT: 'border-l-4 border-green-500 text-green-700 bg-green-50 dark:bg-green-900/30',
  PAYMENT: 'border-l-4 border-red-500 text-red-700 bg-red-50 dark:bg-red-900/30',
  CONTRA:  'border-l-4 border-blue-500 text-blue-700 bg-blue-50 dark:bg-blue-900/30',
}

const todayStr = () => new Date().toISOString().split('T')[0]

// ─── Component ────────────────────────────────────────────────────────────────
export function AllVouchers({ defaultTab = 'ALL' }: { defaultTab?: 'ALL' | 'RECEIPT' | 'PAYMENT' | 'CONTRA' }) {
  const { currentOrg } = useOrganization()

  // List state
  const [entries, setEntries] = useState<PaymentEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [tab, setTab]         = useState<'ALL' | 'RECEIPT' | 'PAYMENT' | 'CONTRA'>(defaultTab)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Form state
  const [showForm, setShowForm] = useState(false)
  const [formType, setFormType] = useState<'RECEIPT' | 'PAYMENT' | 'CONTRA'>('RECEIPT')
  const [saving, setSaving]     = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [vendors, setVendors]     = useState<Vendor[]>([])
  const [accounts, setAccounts]   = useState<Account[]>([])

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

  // Form fields
  const [entryNumber, setEntryNumber] = useState('')
  const [entryDate, setEntryDate]     = useState(todayStr())
  const [partyId, setPartyId]         = useState('')
  const [accountId, setAccountId]     = useState('')
  const [contraAccountId, setContraAccountId] = useState('')
  const [amount, setAmount]           = useState<number | ''>('')
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [reference, setReference]     = useState('')
  const [narration, setNarration]     = useState('')

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchEntries = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('payment_entries')
      .select('*')
      .eq('organization_id', currentOrg.id)
      .order('created_at', { ascending: false })
    if (error) { toast('Failed to load vouchers', 'error'); setLoading(false); return }
    if (data) setEntries(data as PaymentEntry[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const [cRes, vRes, aRes] = await Promise.all([
      supabase.from('customers').select('id, display_name').eq('organization_id', currentOrg.id),
      supabase.from('vendors').select('id, display_name').eq('organization_id', currentOrg.id),
      supabase.from('accounts').select('id, name, type').eq('organization_id', currentOrg.id).eq('type', 'ASSET'),
    ])
    if (cRes.data) setCustomers(cRes.data as Customer[])
    if (vRes.data) setVendors(vRes.data as Vendor[])
    if (aRes.data) setAccounts(aRes.data as Account[])
  }

  useEffect(() => {
    if (currentOrg) { fetchEntries(); fetchDropdowns() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentOrg])

  // Reset tab if defaultTab changes (due to route nav)
  useEffect(() => { setTab(defaultTab) }, [defaultTab])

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
      setPartyId(data.id)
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
      setPartyId(data.id)
      setNewCustomerName('')
      setShowNewCustomer(false)
      toast('Customer added!', 'success')
    }
    setSavingCustomer(false)
  }

  // ── Form helpers ───────────────────────────────────────────────────────────
  const openForm = (type: 'RECEIPT' | 'PAYMENT' | 'CONTRA') => {
    setFormType(type)
    const count = entries.filter(e => e.type === type).length + 1
    const pfx = type === 'RECEIPT' ? 'RV-' : type === 'PAYMENT' ? 'PV-' : 'CT-'
    setEntryNumber(pfx + String(count).padStart(3, '0'))
    setEntryDate(todayStr())
    setPartyId('')
    setAccountId('')
    setContraAccountId('')
    setAmount('')
    setPaymentMode('CASH')
    setReference('')
    setNarration('')
    setShowForm(true)
  }

  // ── Save ───────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!currentOrg) return
    if (!entryNumber.trim()) { toast('Voucher number is required', 'error'); return }
    if (!amount || Number(amount) <= 0) { toast('Valid amount is required', 'error'); return }
    if (formType !== 'CONTRA' && !partyId) { toast('Party selection is required', 'error'); return }
    if (formType === 'CONTRA' && (!accountId || !contraAccountId || accountId === contraAccountId)) {
      toast('Please select two distinct accounts for Contra', 'error'); return
    }
    if (formType !== 'CONTRA' && !accountId) { toast('Bank/Cash account is required', 'error'); return }

    setSaving(true)
    const payload = {
      organization_id: currentOrg.id,
      entry_number:    entryNumber.trim(),
      entry_date:      entryDate,
      type:            formType,
      party_type:      formType === 'RECEIPT' ? 'CUSTOMER' : formType === 'PAYMENT' ? 'VENDOR' : null,
      party_id:        formType === 'CONTRA' ? null : partyId,
      account_id:      accountId,
      contra_account_id: formType === 'CONTRA' ? contraAccountId : null,
      amount:          Number(amount),
      payment_mode:    paymentMode,
      reference_number: reference.trim() || null,
      narration:       narration.trim() || null,
      status:          'POSTED',
    }

    const { error } = await supabase.from('payment_entries').insert(payload)
    if (error) { toast(error.message, 'error'); setSaving(false); return }

    toast(`${formType} voucher saved!`, 'success')
    setShowForm(false)
    fetchEntries()
    setSaving(false)
  }

  // ── Delete ─────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('payment_entries').delete().eq('id', deleteId)
    if (error) toast('Failed to delete: ' + error.message, 'error')
    else { toast('Voucher deleted', 'success'); fetchEntries() }
    setDeleteId(null)
    setDeleting(false)
  }

  // ── Filtered list ──────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let result = entries
    if (tab !== 'ALL') result = result.filter(e => e.type === tab)
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(e =>
        e.entry_number.toLowerCase().includes(q) ||
        (e.narration || '').toLowerCase().includes(q) ||
        (e.reference_number || '').toLowerCase().includes(q)
      )
    }
    return result
  }, [entries, tab, search])

  // ── Helpers ────────────────────────────────────────────────────────────────
  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const getPartyName = (e: PaymentEntry) => {
    if (e.type === 'CONTRA') return '—'
    if (e.type === 'RECEIPT') return customers.find(c => c.id === e.party_id)?.display_name || 'Unknown Customer'
    return vendors.find(v => v.id === e.party_id)?.display_name || 'Unknown Vendor'
  }
  const getAccountName = (id: string | null) => accounts.find(a => a.id === id)?.name || 'Unknown'

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Payment Vouchers</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">
            {filtered.length} {tab === 'ALL' ? 'total records' : `${tab.toLowerCase()}s`}
          </p>
        </div>
        <div className="flex gap-2">
          {tab === 'ALL' || tab === 'RECEIPT' ? (
            <Button onClick={() => openForm('RECEIPT')} className="h-10 px-4 rounded-none uppercase font-bold tracking-widest bg-green-600 hover:bg-green-700 text-white">
              <ArrowDownLeft className="mr-2 h-4 w-4" /> Receipt
            </Button>
          ) : null}
          {tab === 'ALL' || tab === 'PAYMENT' ? (
            <Button onClick={() => openForm('PAYMENT')} className="h-10 px-4 rounded-none uppercase font-bold tracking-widest bg-red-600 hover:bg-red-700 text-white">
              <ArrowUpRight className="mr-2 h-4 w-4" /> Payment
            </Button>
          ) : null}
          {tab === 'ALL' || tab === 'CONTRA' ? (
            <Button onClick={() => openForm('CONTRA')} className="h-10 px-4 rounded-none uppercase font-bold tracking-widest bg-blue-600 hover:bg-blue-700 text-white">
              <ArrowLeftRight className="mr-2 h-4 w-4" /> Contra
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="flex border border-border divide-x divide-border rounded-none">
          {['ALL', 'RECEIPT', 'PAYMENT', 'CONTRA'].map(t => (
            <button key={t} onClick={() => setTab(t as any)}
              className={`px-4 py-2 text-xs font-black uppercase tracking-widest transition-colors ${tab === t ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:text-foreground'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search vouchers..."
            className="w-full border border-border bg-background pl-9 pr-4 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={8} />
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-border rounded-none p-16 text-center space-y-4">
          <Wallet className="h-12 w-12 text-muted-foreground/40 mx-auto" />
          <div>
            <p className="font-black text-lg">No vouchers found</p>
            <p className="text-muted-foreground text-sm mt-1">Record a new receipt, payment, or contra entry.</p>
          </div>
        </div>
      ) : (
        <div className="border border-border rounded-none overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {['Voucher #', 'Date', 'Type', 'Party', 'Account', 'Mode', 'Amount', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(e => (
                <tr key={e.id} className="hover:bg-muted/40 transition-colors group">
                  <td className="px-4 py-3 font-mono font-bold whitespace-nowrap">{e.entry_number}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums whitespace-nowrap">{e.entry_date}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block border text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-none ${TYPE_STYLES[e.type]}`}>
                      {e.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium whitespace-nowrap">{getPartyName(e)}</td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {e.type === 'CONTRA' 
                      ? `${getAccountName(e.account_id)} → ${getAccountName(e.contra_account_id)}`
                      : getAccountName(e.account_id)
                    }
                  </td>
                  <td className="px-4 py-3 text-xs font-black tracking-widest text-muted-foreground">{e.payment_mode}</td>
                  <td className="px-4 py-3 font-mono font-bold text-right">{fmt(e.amount)}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setDeleteId(e.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/20">
                <td colSpan={6} className="px-4 py-3 text-xs font-black uppercase tracking-widest text-muted-foreground text-right">
                  Total
                </td>
                <td className="px-4 py-3 font-mono font-black text-right">
                  {fmt(filtered.reduce((s, e) => s + e.amount, 0))}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* ── Create Voucher Modal ── */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title={`New ${formType} Voucher`} size="md">
        <div className="space-y-4 pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Voucher No *</label>
              <input value={entryNumber} onChange={e => setEntryNumber(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Date *</label>
              <input type="date" value={entryDate} onChange={e => setEntryDate(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
          </div>

          {formType !== 'CONTRA' && (
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">
                {formType === 'RECEIPT' ? 'Received From (Customer) *' : 'Paid To (Vendor) *'}
              </label>
              <select value={partyId} onChange={e => setPartyId(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select {formType === 'RECEIPT' ? 'customer' : 'vendor'}...</option>
                {(formType === 'RECEIPT' ? customers : vendors).map(p => (
                  <option key={p.id} value={p.id}>{p.display_name}</option>
                ))}
              </select>
              {formType === 'RECEIPT' && (!showNewCustomer ? (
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
              ))}
              {formType === 'PAYMENT' && (!showNewVendor ? (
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
              ))}
            </div>
          )}

          {formType === 'CONTRA' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black uppercase tracking-widest mb-1">From Account *</label>
                <select value={accountId} onChange={e => setAccountId(e.target.value)}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                  <option value="">Select source account...</option>
                  {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-widest mb-1">To Account *</label>
                <select value={contraAccountId} onChange={e => setContraAccountId(e.target.value)}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                  <option value="">Select destination account...</option>
                  {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">
                Deposit To / Pay From Account *
              </label>
              <select value={accountId} onChange={e => setAccountId(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select bank/cash account...</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Amount *</label>
              <input type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(parseFloat(e.target.value) || '')}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Mode</label>
              <select value={paymentMode} onChange={e => setPaymentMode(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                {['CASH', 'CHEQUE', 'NEFT', 'RTGS', 'UPI', 'OTHER'].map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-widest mb-1">Ref / Cheque No.</label>
            <input value={reference} onChange={e => setReference(e.target.value)}
              className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-widest mb-1">Narration</label>
            <textarea value={narration} onChange={e => setNarration(e.target.value)} rows={2}
              className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary resize-none" />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}
              className="rounded-none font-black uppercase tracking-widest px-6">
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}
              className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">
              {saving ? 'Saving…' : 'Save Voucher'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete Voucher"
        message="Are you sure you want to delete this payment entry? This will reverse any accounting impacts."
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}
