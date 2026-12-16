import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { TableSkeleton } from '@/components/ui/Skeleton'
import { toast } from '@/components/ui/Toast'
import { ConfirmDialog } from '@/components/ui/Modal'
import { Warehouse, Plus, X, Trash2 } from 'lucide-react'

type Godown = {
  id: string
  name: string
  address: string | null
  is_default: boolean
}

const EMPTY_FORM = { name: '', address: '', is_default: false }

export function Godowns() {
  const { currentOrg } = useOrganization()
  const [godowns, setGodowns] = useState<Godown[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  useEffect(() => {
    if (currentOrg) fetchGodowns()
  }, [currentOrg])

  const fetchGodowns = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('godowns')
      .select('*')
      .eq('organization_id', currentOrg!.id)
      .order('name')
    if (data) setGodowns(data)
    setLoading(false)
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg || !form.name.trim()) return
    setSaving(true)
    try {
      if (form.is_default) {
        await supabase
          .from('godowns')
          .update({ is_default: false })
          .eq('organization_id', currentOrg.id)
      }
      const { error } = await supabase.from('godowns').insert({
        organization_id: currentOrg.id,
        name: form.name.trim(),
        address: form.address.trim() || null,
        is_default: form.is_default,
      })
      if (error) throw error
      toast('Godown added!', 'success')
      setForm(EMPTY_FORM)
      setShowForm(false)
      await fetchGodowns()
    } catch {
      toast('Failed to add godown', 'error')
    }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    const { error } = await supabase.from('godowns').delete().eq('id', deleteId)
    if (error) {
      toast('Failed to delete godown', 'error')
    } else {
      toast('Godown deleted', 'success')
      setGodowns(prev => prev.filter(g => g.id !== deleteId))
    }
    setDeleteId(null)
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Godowns</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">
            {godowns.length} warehouse location{godowns.length !== 1 ? 's' : ''} on record
          </p>
        </div>
        <Button
          onClick={() => { setShowForm(!showForm); setForm(EMPTY_FORM) }}
          className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white"
        >
          {showForm
            ? <><X className="mr-2 h-4 w-4" />Cancel</>
            : <><Plus className="mr-2 h-4 w-4" />Add Godown</>}
        </Button>
      </div>

      {/* Inline Add Form */}
      {showForm && (
        <Card className="rounded-none border-2 border-primary">
          <CardHeader className="border-b border-border bg-primary/5">
            <CardTitle className="font-black uppercase tracking-widest text-sm text-primary">
              New Godown
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleAdd}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                    placeholder="Main Warehouse"
                    required
                    className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">
                    Address
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={e => setForm(p => ({ ...p, address: e.target.value }))}
                    placeholder="123 Industrial Area, City"
                    className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="flex items-end pb-0.5">
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={form.is_default}
                      onChange={e => setForm(p => ({ ...p, is_default: e.target.checked }))}
                      className="w-4 h-4 accent-primary"
                    />
                    <span className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                      Set as Default
                    </span>
                  </label>
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <Button
                  type="submit"
                  disabled={saving || !form.name.trim()}
                  className="px-6 py-2 rounded-none bg-primary text-white font-bold uppercase tracking-widest"
                >
                  {saving ? 'Saving...' : 'Save Godown'}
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
        <TableSkeleton rows={4} cols={4} />
      ) : (
        <Card className="rounded-none">
          <CardHeader className="border-b border-border bg-muted/30">
            <CardTitle className="font-black uppercase tracking-widest text-sm flex items-center gap-2">
              <Warehouse className="h-4 w-4" /> Godown Directory ({godowns.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {godowns.length === 0 ? (
              <div className="p-16 text-center space-y-4">
                <Warehouse className="h-12 w-12 text-muted-foreground/40 mx-auto" />
                <p className="font-black text-lg">No godowns yet</p>
                <p className="text-muted-foreground text-sm">
                  Add your first warehouse location to get started.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/20">
                      {['Name', 'Address', 'Default', 'Actions'].map(h => (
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
                    {godowns.map(g => (
                      <tr key={g.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 font-bold">{g.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{g.address || '—'}</td>
                        <td className="px-4 py-3">
                          {g.is_default && (
                            <span className="inline-block px-2 py-0.5 text-xs font-black uppercase tracking-widest border border-green-500 text-green-600 bg-green-50 dark:bg-green-950/30">
                              DEFAULT
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setDeleteId(g.id)}
                            className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete godown"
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
        title="Delete Godown"
        message="Are you sure you want to delete this godown? This action cannot be undone."
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}
