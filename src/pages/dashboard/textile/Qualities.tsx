import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { ConfirmDialog } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { Plus, Package, Trash2 } from 'lucide-react'

type Quality = {
  id: string
  name: string
  construction: string | null
  width_inches: number | null
  gsm: number | null
  notes: string | null
}

export function Qualities() {
  const { currentOrg } = useOrganization()
  const [qualities, setQualities] = useState<Quality[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [name, setName] = useState('')
  const [construction, setConstruction] = useState('')
  const [widthInches, setWidthInches] = useState<number | ''>('')
  const [gsm, setGsm] = useState<number | ''>('')
  const [notes, setNotes] = useState('')

  const fetch = async () => {
    if (!currentOrg) return
    setLoading(true)
    const { data, error } = await supabase.from('textile_qualities').select('*').eq('organization_id', currentOrg.id).order('name')
    if (error) { toast('Failed to load qualities', 'error') } else setQualities(data ?? [])
    setLoading(false)
  }

  useEffect(() => { if (currentOrg) fetch() }, [currentOrg])

  const resetForm = () => { setName(''); setConstruction(''); setWidthInches(''); setGsm(''); setNotes('') }

  const handleSave = async () => {
    if (!currentOrg) return
    if (!name.trim()) { toast('Quality name is required', 'error'); return }
    setSaving(true)
    const { error } = await supabase.from('textile_qualities').insert({
      organization_id: currentOrg.id,
      name: name.trim(),
      construction: construction.trim() || null,
      width_inches: widthInches || null,
      gsm: gsm || null,
      notes: notes.trim() || null,
    })
    if (error) toast(error.message, 'error')
    else { toast('Quality added!', 'success'); resetForm(); setShowForm(false); fetch() }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error } = await supabase.from('textile_qualities').delete().eq('id', deleteId)
    if (error) toast(error.message, 'error')
    else { toast('Quality deleted', 'success'); fetch() }
    setDeleteId(null); setDeleting(false)
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Quality Master</h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">Fabric quality & construction records · {qualities.length} qualities</p>
        </div>
        <Button onClick={() => { resetForm(); setShowForm(s => !s) }} className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          <Plus className="mr-2 h-4 w-4" /> Add Quality
        </Button>
      </div>

      {showForm && (
        <div className="border-2 border-primary p-6 space-y-4 bg-primary/5">
          <p className="font-black uppercase tracking-widest text-sm">New Fabric Quality</p>
          <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Name *</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. 60s Cotton Poplin"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Construction</label>
              <input value={construction} onChange={e => setConstruction(e.target.value)} placeholder="e.g. 40x40 / 133x72"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary font-mono" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Width (inches)</label>
              <input type="number" value={widthInches} onChange={e => setWidthInches(parseFloat(e.target.value) || '')} placeholder="44"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-widest mb-1">GSM</label>
              <input type="number" value={gsm} onChange={e => setGsm(parseFloat(e.target.value) || '')} placeholder="120"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-black uppercase tracking-widest mb-1">Notes</label>
              <input value={notes} onChange={e => setNotes(e.target.value)}
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <Button onClick={handleSave} disabled={saving} className="rounded-none bg-primary text-white font-black uppercase tracking-widest px-6">{saving ? 'Saving…' : 'Save Quality'}</Button>
            <Button variant="outline" onClick={() => setShowForm(false)} className="rounded-none font-black uppercase tracking-widest px-6">Cancel</Button>
          </div>
        </div>
      )}

      {loading ? <TableSkeleton rows={6} cols={5} /> : qualities.length === 0 ? (
        <div className="border-2 border-dashed border-border p-16 text-center space-y-3">
          <Package className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="font-black uppercase tracking-widest">No qualities yet</p>
          <p className="text-sm text-muted-foreground">Add fabric qualities used in your grey cloth trading.</p>
        </div>
      ) : (
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {['Quality Name', 'Construction', 'Width (in)', 'GSM', 'Notes', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {qualities.map(q => (
                <tr key={q.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-bold">{q.name}</td>
                  <td className="px-4 py-3 font-mono text-muted-foreground text-xs">{q.construction ?? '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{q.width_inches ?? '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{q.gsm ?? '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">{q.notes ?? '—'}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => setDeleteId(q.id)} className="p-1.5 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog open={!!deleteId} title="Delete Quality" message="Delete this fabric quality? This may affect existing challans." confirmLabel={deleting ? 'Deleting…' : 'Delete'} danger onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </div>
  )
}
