import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { toast } from '@/components/ui/Toast'
import { ConfirmDialog } from '@/components/ui/Modal'
import { Ruler, Plus, X, Trash2 } from 'lucide-react'

type UnitOfMeasure = {
  id: string
  name: string
  symbol: string
}

const EMPTY_FORM = { name: '', symbol: '' }

const DEFAULT_UNITS = [
  { name: 'Pieces', symbol: 'PCS' },
  { name: 'Metres', symbol: 'MTR' },
  { name: 'Kilograms', symbol: 'KG' },
  { name: 'Numbers', symbol: 'NOS' },
  { name: 'Box', symbol: 'BOX' },
]

export function UnitsOfMeasure() {
  const { currentOrg } = useOrganization()
  const [units, setUnits] = useState<UnitOfMeasure[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  useEffect(() => {
    if (currentOrg) fetchUnits()
  }, [currentOrg])

  const fetchUnits = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('units_of_measure')
      .select('*')
      .eq('organization_id', currentOrg!.id)
      .order('name')
    if (data) {
      if (data.length === 0) {
        await seedDefaults()
      } else {
        setUnits(data)
        setLoading(false)
      }
    } else {
      setLoading(false)
    }
  }

  const seedDefaults = async () => {
    const rows = DEFAULT_UNITS.map(u => ({
      organization_id: currentOrg!.id,
      name: u.name,
      symbol: u.symbol,
    }))
    const { data, error } = await supabase
      .from('units_of_measure')
      .insert(rows)
      .select()
    if (!error && data) {
      setUnits(data)
      toast('Default units seeded!', 'info')
    }
    setLoading(false)
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg || !form.name.trim() || !form.symbol.trim()) return
    setSaving(true)
    const { error, data } = await supabase
      .from('units_of_measure')
      .insert({
        organization_id: currentOrg.id,
        name: form.name.trim(),
        symbol: form.symbol.trim().toUpperCase(),
      })
      .select()
      .single()
    if (error) {
      toast('Failed to add unit', 'error')
    } else {
      toast('Unit added!', 'success')
      setUnits(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
      setForm(EMPTY_FORM)
      setShowForm(false)
    }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    const { error } = await supabase.from('units_of_measure').delete().eq('id', deleteId)
    if (error) {
      toast('Failed to delete unit', 'error')
    } else {
      toast('Unit deleted', 'success')
      setUnits(prev => prev.filter(u => u.id !== deleteId))
    }
    setDeleteId(null)
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Units of Measure</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">
            {units.length} unit{units.length !== 1 ? 's' : ''} configured
          </p>
        </div>
        <Button
          onClick={() => { setShowForm(!showForm); setForm(EMPTY_FORM) }}
          className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white"
        >
          {showForm
            ? <><X className="mr-2 h-4 w-4" />Cancel</>
            : <><Plus className="mr-2 h-4 w-4" />Add Unit</>}
        </Button>
      </div>

      {/* Inline Add Form */}
      {showForm && (
        <Card className="rounded-none border-2 border-primary">
          <CardHeader className="border-b border-border bg-primary/5">
            <CardTitle className="font-black uppercase tracking-widest text-sm text-primary">
              New Unit of Measure
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleAdd}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-md">
                <div>
                  <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                    placeholder="Pieces"
                    required
                    className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">
                    Symbol *
                  </label>
                  <input
                    type="text"
                    value={form.symbol}
                    onChange={e => setForm(p => ({ ...p, symbol: e.target.value }))}
                    placeholder="PCS"
                    required
                    className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <Button
                  type="submit"
                  disabled={saving || !form.name.trim() || !form.symbol.trim()}
                  className="px-6 py-2 rounded-none bg-primary text-white font-bold uppercase tracking-widest"
                >
                  {saving ? 'Saving...' : 'Save Unit'}
                </Button>
                <Button
                  type="button"
                  onClick={() => setShowForm(false)}
                  variant="outline"
                  className="px-6 py-2 rounded-none font-bold uppercase tracking-widest"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Table */}
      {loading ? (
        <TableSkeleton rows={5} cols={3} />
      ) : (
        <Card className="rounded-none">
          <CardHeader className="border-b border-border bg-muted/30">
            <CardTitle className="font-black uppercase tracking-widest text-sm flex items-center gap-2">
              <Ruler className="h-4 w-4" /> Unit Catalogue ({units.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {units.length === 0 ? (
              <div className="p-16 text-center space-y-4">
                <Ruler className="h-12 w-12 text-muted-foreground/40 mx-auto" />
                <p className="font-black text-lg">No units configured</p>
                <p className="text-muted-foreground text-sm">
                  Add your first unit of measure to get started.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/20">
                      {['Name', 'Symbol', 'Actions'].map(h => (
                        <th
                          key={h}
                          className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {units.map(u => (
                      <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 font-bold">{u.name}</td>
                        <td className="px-4 py-3">
                          <span className="inline-block px-2 py-0.5 font-mono text-xs font-black uppercase tracking-widest border border-border bg-muted/30">
                            {u.symbol}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setDeleteId(u.id)}
                            className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete unit"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteId}
        title="Delete Unit"
        message="Are you sure you want to delete this unit of measure? Products using this unit may be affected."
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}
