import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/LabelCard'
import { Users, Plus, X, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useOrganization } from '@/hooks/useOrganization'
import { supabase } from '@/lib/supabase'
import { toast } from '@/components/ui/Toast'
import { ConfirmDialog } from '@/components/ui/Modal'

type Deductee = {
  id: string
  name: string
  pan: string
  deductee_type: string
  email: string
  phone: string
  address: string
}

const TYPES = ['INDIVIDUAL', 'HUF', 'FIRM', 'COMPANY', 'AOP', 'BOI', 'GOVERNMENT', 'OTHER']
const empty = { name: '', pan: '', deductee_type: 'INDIVIDUAL', email: '', phone: '', address: '' }

export function TDSDeductees() {
  const { currentOrg } = useOrganization()
  const [deductees, setDeductees] = useState<Deductee[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(empty)
  const [editId, setEditId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (currentOrg) fetch() }, [currentOrg])

  const fetch = async () => {
    setLoading(true)
    const { data } = await supabase.from('tds_deductees').select('*')
      .eq('organization_id', currentOrg!.id).order('name')
    if (data) setDeductees(data as Deductee[])
    setLoading(false)
  }

  const save = async () => {
    if (!form.name) return
    setSaving(true)
    if (editId) {
      const { data } = await supabase.from('tds_deductees').update(form).eq('id', editId).select().single()
      if (data) setDeductees(prev => prev.map(d => d.id === editId ? data as Deductee : d))
    } else {
      const { data } = await supabase.from('tds_deductees').insert([{ ...form, organization_id: currentOrg!.id }]).select().single()
      if (data) setDeductees(prev => [...prev, data as Deductee])
    }
    setForm(empty); setEditId(null); setShowForm(false); setSaving(false)
  }

  const [deleteId, setDeleteId] = useState<string | null>(null)

  const del = async (id: string) => {
    await supabase.from('tds_deductees').delete().eq('id', id)
    setDeductees(prev => prev.filter(d => d.id !== id))
    setDeleteId(null)
    toast('Deductee deleted', 'success')
  }

  const startEdit = (d: Deductee) => {
    setForm({ name: d.name, pan: d.pan, deductee_type: d.deductee_type, email: d.email, phone: d.phone, address: d.address })
    setEditId(d.id); setShowForm(true)
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">TDS Deductees</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">Deductee Master — PAN & TDS Party Management</p>
        </div>
        <Button onClick={() => { setShowForm(!showForm); setForm(empty); setEditId(null) }}
          className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white">
          {showForm ? <><X className="mr-2 h-4 w-4" />Cancel</> : <><Plus className="mr-2 h-4 w-4" />Add Deductee</>}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="rounded-none border-t-4 border-t-primary">
          <CardContent className="p-6">
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Total Deductees</p>
            <p className="text-3xl font-black">{deductees.length}</p>
          </CardContent>
        </Card>
        <Card className="rounded-none border-t-4 border-t-green-500">
          <CardContent className="p-6">
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">With PAN Verified</p>
            <p className="text-3xl font-black">{deductees.filter(d => d.pan && d.pan.length === 10).length}</p>
          </CardContent>
        </Card>
        <Card className="rounded-none border-t-4 border-t-yellow-500">
          <CardContent className="p-6">
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Missing PAN</p>
            <p className="text-3xl font-black text-yellow-600">{deductees.filter(d => !d.pan || d.pan.length !== 10).length}</p>
          </CardContent>
        </Card>
      </div>

      {showForm && (
        <Card className="rounded-none border-2 border-primary">
          <CardHeader className="border-b border-border bg-primary/5">
            <CardTitle className="font-black uppercase tracking-widest text-sm text-primary">
              {editId ? 'Edit Deductee' : 'New Deductee'}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { key: 'name', label: 'Name *', placeholder: 'Full legal name' },
                { key: 'pan', label: 'PAN', placeholder: 'ABCDE1234F' },
                { key: 'email', label: 'Email', placeholder: 'deductee@email.com' },
                { key: 'phone', label: 'Phone', placeholder: '+91 98765 43210' },
              ].map(f => (
                <div key={f.key}>
                  <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">{f.label}</label>
                  <input value={(form as any)[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
                </div>
              ))}
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Deductee Type</label>
                <select value={form.deductee_type} onChange={e => setForm(p => ({ ...p, deductee_type: e.target.value }))}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary">
                  {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="col-span-2 md:col-span-3">
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Address</label>
                <textarea value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} rows={2}
                  className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <Button onClick={save} disabled={saving || !form.name}
                className="px-6 py-2 rounded-none bg-primary text-white font-bold uppercase tracking-widest">
                {saving ? 'Saving...' : editId ? 'Update' : 'Save'}
              </Button>
              <Button onClick={() => { setShowForm(false); setForm(empty); setEditId(null) }} variant="outline"
                className="px-6 py-2 rounded-none font-bold uppercase tracking-widest">Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-none">
        <CardHeader className="border-b border-border bg-muted/30">
          <CardTitle className="font-black uppercase tracking-widest text-sm flex items-center gap-2">
            <Users className="h-4 w-4" /> Deductee Register ({deductees.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/20">
                  {['Name', 'PAN', 'Type', 'Email', 'Phone', 'Actions'].map(h => (
                    <th key={h} className="text-left px-4 py-3 font-black text-xs uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading && <tr><td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">Loading...</td></tr>}
                {!loading && deductees.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-12 text-center">
                    <Users className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="font-bold text-muted-foreground">No deductees yet. Add your first TDS party.</p>
                  </td></tr>
                )}
                {deductees.map(d => (
                  <tr key={d.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-bold">{d.name}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {d.pan ? (
                        <span className={`px-2 py-1 border rounded-none text-xs font-black ${d.pan.length === 10 ? 'border-green-500 text-green-600 bg-green-50' : 'border-yellow-500 text-yellow-600 bg-yellow-50'}`}>
                          {d.pan}
                        </span>
                      ) : <span className="text-muted-foreground italic text-xs">Not provided</span>}
                    </td>
                    <td className="px-4 py-3 text-xs font-black text-muted-foreground">{d.deductee_type}</td>
                    <td className="px-4 py-3 text-muted-foreground">{d.email || '—'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{d.phone || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => startEdit(d)} className="p-1 text-muted-foreground hover:text-primary transition-colors">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button onClick={() => setDeleteId(d.id)} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete Deductee"
        message="Are you sure you want to delete this deductee? This action cannot be undone."
        danger
        confirmLabel="Yes, Delete"
        onConfirm={() => deleteId && del(deleteId)}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}

