import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Plus, Scale, Trash2, AlertTriangle, TrendingDown, TrendingUp } from 'lucide-react'

type Quality = { id: string; name: string }

type WeightVariation = {
  id: string
  variation_date: string
  grey_challan_id: string | null
  quality_id: string | null
  takas: number
  expected_weight: number
  actual_weight: number
  variation_kg: number
  rate: number
  variation_amount: number
  notes: string | null
  textile_qualities: { name: string } | null
}

const todayStr = () => new Date().toISOString().split('T')[0]

export function WeightVariation() {
  const { currentOrg } = useOrganization()
  const [records, setRecords] = useState<WeightVariation[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [qualities, setQualities] = useState<Quality[]>([])

  // Form
  const [variationDate, setVariationDate]     = useState(todayStr())
  const [qualityId, setQualityId]             = useState('')
  const [takas, setTakas]                     = useState<number | ''>('')
  const [expectedWeight, setExpectedWeight]   = useState<number | ''>('')
  const [actualWeight, setActualWeight]       = useState<number | ''>('')
  const [rate, setRate]                       = useState<number | ''>('')
  const [notes, setNotes]                     = useState('')

  const variationKg     = (actualWeight || 0) - (expectedWeight || 0)
  const variationAmount = Math.abs(variationKg) * (rate || 0)

  const fetchRecords = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase
      .from('weight_variations')
      .select('*, textile_qualities(name)')
      .eq('organization_id', currentOrg.id)
      .order('variation_date', { ascending: false })
    if (error) toast('Failed to load weight variations', 'error')
    else setRecords((data ?? []) as unknown as WeightVariation[])
    setLoading(false)
  }

  const fetchDropdowns = async () => {
    if (!currentOrg) return
    const { data } = await supabase.from('textile_qualities').select('id, name').eq('organization_id', currentOrg.id)
    if (data) setQualities(data as Quality[])
  }

  useEffect(() => { if (currentOrg) { fetchRecords(); fetchDropdowns() } }, [currentOrg])

  const openForm = () => {
    setVariationDate(todayStr()); setQualityId(''); setTakas('')
    setExpectedWeight(''); setActualWeight(''); setRate(''); setNotes('')
    setShowForm(true)
  }

  const handleSave = async () => {
    if (!currentOrg) return
    if (!takas || !expectedWeight || !actualWeight) { toast('Takas, expected and actual weight are required', 'error'); return }
    setSaving(true)
    const { error } = await supabase.from('weight_variations').insert({
      organization_id: currentOrg.id,
      variation_date: variationDate,
      quality_id: qualityId || null,
      takas: takas || 0,
      expected_weight: expectedWeight || 0,
      actual_weight: actualWeight || 0,
      variation_kg: variationKg,
      rate: rate || 0,
      variation_amount: variationAmount,
      notes: notes.trim() || null,
    })
    if (error) toast(error.message, 'error')
    else { toast('Weight variation recorded!', 'success'); setShowForm(false); fetchRecords() }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('weight_variations').delete().eq('id', deleteId)
    if (error) toast(error.message, 'error')
    else { toast('Deleted', 'success'); fetchRecords() }
    setDeleteId(null); setDeleting(false)
  }

  const currency = currentOrg?.currency ?? '₹'
  const fmt = (n: number) => `${currency} ${Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

  const totalExcess  = records.filter(r => r.variation_kg > 0).reduce((s, r) => s + r.variation_kg, 0)
  const totalShort   = records.filter(r => r.variation_kg < 0).reduce((s, r) => s + Math.abs(r.variation_kg), 0)
  const totalImpact  = records.reduce((s, r) => s + r.variation_amount, 0)

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter flex items-center gap-3">
            <Scale className="h-8 w-8" />Weight Variation
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Track grey cloth weight discrepancies · {records.length} records</p>
        </div>
        <Button onClick={openForm} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> Add Variation
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Records', value: String(records.length),                                     color: 'border-t-primary',   icon: Scale },
          { label: 'Excess Weight', value: `${totalExcess.toFixed(3)} kg`,                            color: 'border-t-green-500', icon: TrendingUp },
          { label: 'Short Weight',  value: `${totalShort.toFixed(3)} kg`,                             color: 'border-t-red-500',   icon: TrendingDown },
          { label: 'Total Impact',  value: fmt(totalImpact),                                          color: 'border-t-yellow-500',icon: AlertTriangle },
        ].map(c => (
          <div key={c.label} className={`border border-border border-t-4 ${c.color} p-4 bg-background`}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">{c.label}</p>
              <c.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-xl font-black tabular-nums">{c.value}</p>
          </div>
        ))}
      </div>

      {loading ? <TableSkeleton rows={6} cols={8} /> : records.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <Scale className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No weight variations recorded</p>
          <p className="text-sm text-muted-foreground">Record grey cloth weight discrepancies here.</p>
          <Button onClick={openForm} className="rounded-none bg-primary text-white font-bold uppercase tracking-widest">
            <Plus className="mr-2 h-4 w-4" />Add First Record
          </Button>
        </div>
      ) : (
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border bg-muted/30">
              {['Date', 'Quality', 'Takas', 'Expected (kg)', 'Actual (kg)', 'Variation', 'Rate', 'Impact', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest whitespace-nowrap">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y divide-border">
              {records.map(r => {
                const isExcess = r.variation_kg > 0
                const isShort  = r.variation_kg < 0
                return (
                  <tr key={r.id} className={`hover:bg-muted/40 transition-colors ${isShort ? 'border-l-4 border-red-400' : isExcess ? 'border-l-4 border-green-400' : ''}`}>
                    <td className="px-4 py-3 text-muted-foreground tabular-nums">{r.variation_date}</td>
                    <td className="px-4 py-3 font-medium">{r.textile_qualities?.name ?? '—'}</td>
                    <td className="px-4 py-3 tabular-nums font-bold">{r.takas}</td>
                    <td className="px-4 py-3 tabular-nums">{r.expected_weight?.toFixed(3)}</td>
                    <td className="px-4 py-3 tabular-nums">{r.actual_weight?.toFixed(3)}</td>
                    <td className={`px-4 py-3 tabular-nums font-bold flex items-center gap-1 ${isShort ? 'text-red-600' : isExcess ? 'text-green-600' : 'text-muted-foreground'}`}>
                      {isShort ? <TrendingDown className="h-3.5 w-3.5" /> : isExcess ? <TrendingUp className="h-3.5 w-3.5" /> : null}
                      {r.variation_kg > 0 ? '+' : ''}{r.variation_kg?.toFixed(3)} kg
                    </td>
                    <td className="px-4 py-3 font-mono">{r.rate ? fmt(r.rate) : '—'}</td>
                    <td className={`px-4 py-3 font-mono font-bold ${isShort ? 'text-red-600' : isExcess ? 'text-green-600' : ''}`}>{r.variation_amount ? fmt(r.variation_amount) : '—'}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => setDeleteId(r.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot><tr className="border-t-2 border-border bg-muted/20 font-black">
              <td colSpan={5} className="px-4 py-2 text-xs uppercase tracking-widest">Net Impact</td>
              <td className="px-4 py-2 font-mono">{(totalExcess - totalShort).toFixed(3)} kg</td>
              <td />
              <td className="px-4 py-2 font-mono">{fmt(totalImpact)}</td>
              <td />
            </tr></tfoot>
          </table>
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Record Weight Variation" size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Date</label>
              <input type="date" value={variationDate} onChange={e => setVariationDate(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Quality</label>
              <select value={qualityId} onChange={e => setQualityId(e.target.value)} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                <option value="">Select quality...</option>
                {qualities.map(q => <option key={q.id} value={q.id}>{q.name}</option>)}</select></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Takas</label>
              <input type="number" min="0" value={takas} onChange={e => setTakas(parseInt(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Rate per kg</label>
              <input type="number" min="0" step="0.01" value={rate} onChange={e => setRate(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Expected Weight (kg)</label>
              <input type="number" min="0" step="0.001" value={expectedWeight} onChange={e => setExpectedWeight(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
            <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Actual Weight (kg)</label>
              <input type="number" min="0" step="0.001" value={actualWeight} onChange={e => setActualWeight(parseFloat(e.target.value) || '')} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" /></div>
          </div>

          {/* Live calculation preview */}
          {(expectedWeight || actualWeight) ? (
            <div className={`border-2 p-3 text-sm ${variationKg < 0 ? 'border-red-500 bg-red-50 dark:bg-red-900/20' : variationKg > 0 ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : 'border-border'}`}>
              <div className="flex items-center justify-between">
                <span className="font-black uppercase tracking-widest text-xs">
                  {variationKg === 0 ? 'No variation' : variationKg < 0 ? '⚠ Short weight' : '✓ Excess weight'}
                </span>
                <div className="text-right">
                  <p className="font-black text-lg tabular-nums">{variationKg > 0 ? '+' : ''}{variationKg.toFixed(3)} kg</p>
                  {rate ? <p className="text-xs font-mono text-muted-foreground">Impact: {fmt(variationAmount)}</p> : null}
                </div>
              </div>
            </div>
          ) : null}

          <div><label className="block text-xs font-black uppercase tracking-widest mb-1">Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary resize-none" /></div>

          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">{saving ? 'Saving…' : 'Save Record'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Record" message="Delete this weight variation record?" confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
