import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/LabelCard'
import { Plus, GripVertical, Phone, Mail, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { useOrganization } from '@/hooks/useOrganization'
import { supabase } from '@/lib/supabase'
import { toast } from '@/components/ui/Toast'

type Lead = {
  id: string
  company_name: string
  contact_person: string
  phone: string
  email: string
  status: 'NEW' | 'CONTACTED' | 'PROPOSAL' | 'WON' | 'LOST'
  estimated_value: number
}

const STAGES = ['NEW', 'CONTACTED', 'PROPOSAL', 'WON', 'LOST'] as const

const STAGE_COLORS: Record<string, string> = {
  NEW: 'border-t-primary',
  CONTACTED: 'border-t-yellow-500',
  PROPOSAL: 'border-t-orange-500',
  WON: 'border-t-green-500',
  LOST: 'border-t-red-500',
}

export function SalesPipeline() {
  const { currentOrg } = useOrganization()
  const [leads, setLeads] = useState<Lead[]>([])
  const [showModal, setShowModal] = useState(false)
  const [addingToStage, setAddingToStage] = useState<string>('NEW')
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState({ company_name: '', contact_person: '', phone: '', email: '', estimated_value: '' })

  useEffect(() => { if (currentOrg) fetchLeads() }, [currentOrg])

  const fetchLeads = async () => {
    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .eq('organization_id', currentOrg!.id)
      .order('created_at', { ascending: false })
    if (error) { toast('Could not load leads. Make sure the leads table migration has been run.', 'error'); return }
    if (data) setLeads(data as Lead[])
  }

  const openAdd = (stage: string) => {
    setAddingToStage(stage)
    setForm({ company_name: '', contact_person: '', phone: '', email: '', estimated_value: '' })
    setShowModal(true)
  }

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg || !form.company_name) return
    setSaving(true)
    const { data, error } = await supabase
      .from('leads')
      .insert([{
        organization_id: currentOrg.id,
        company_name: form.company_name,
        contact_person: form.contact_person,
        phone: form.phone,
        email: form.email,
        estimated_value: parseFloat(form.estimated_value) || 0,
        status: addingToStage
      }])
      .select()
      .single()

    if (error) { toast('Failed to add lead: ' + error.message, 'error') }
    else { setLeads(prev => [data as Lead, ...prev]); setShowModal(false); toast('Lead added!', 'success') }
    setSaving(false)
  }

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('leads').delete().eq('id', id)
    if (error) { toast('Failed to delete lead', 'error') }
    else { setLeads(prev => prev.filter(l => l.id !== id)); setDeleteId(null); toast('Lead deleted', 'success') }
  }

  const handleDragStart = (e: React.DragEvent, id: string) => { e.dataTransfer.setData('leadId', id) }
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault() }

  const handleDrop = async (e: React.DragEvent, newStatus: string) => {
    e.preventDefault()
    const leadId = e.dataTransfer.getData('leadId')
    if (!leadId) return
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: newStatus as any } : l))
    await supabase.from('leads').update({ status: newStatus }).eq('id', leadId)
    toast(`Lead moved to ${newStatus}`, 'info')
  }

  const currency = currentOrg?.currency ?? '₹'

  return (
    <div className="p-8 h-[calc(100vh-4rem)] flex flex-col space-y-6 animate-in fade-in duration-500 overflow-hidden">
      <div className="flex justify-between items-end shrink-0">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Sales Pipeline</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">Kanban Lead Tracking Engine · {leads.length} leads</p>
        </div>
        <Button
          onClick={() => openAdd('NEW')}
          className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white"
        >
          <Plus className="mr-2 h-4 w-4" /> New Lead
        </Button>
      </div>

      <div className="flex-1 overflow-x-auto pb-4">
        <div className="flex h-full gap-4 min-w-max">
          {STAGES.map(stage => {
            const stageLeads = leads.filter(l => l.status === stage)
            const stageTotal = stageLeads.reduce((sum, l) => sum + (l.estimated_value || 0), 0)

            return (
              <div
                key={stage}
                className={`w-72 flex flex-col bg-muted/20 border border-border border-t-4 ${STAGE_COLORS[stage]}`}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, stage)}
              >
                <div className="px-4 py-3 border-b border-border bg-muted/30 flex items-center justify-between shrink-0">
                  <div>
                    <p className="font-black text-xs uppercase tracking-widest">{stage}</p>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">
                      {stageLeads.length} leads · {currency} {stageTotal.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <button
                    onClick={() => openAdd(stage)}
                    title={`Add lead to ${stage}`}
                    className="h-7 w-7 flex items-center justify-center border border-border hover:border-primary hover:text-primary hover:bg-primary/10 transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-2 sleek-scrollbar">
                  {stageLeads.length === 0 && (
                    <div
                      onClick={() => openAdd(stage)}
                      className="border border-dashed border-border/50 p-4 text-center text-xs text-muted-foreground cursor-pointer hover:border-primary/40 hover:text-primary/60 transition-colors"
                    >
                      + Add lead here
                    </div>
                  )}
                  {stageLeads.map(lead => (
                    <Card
                      key={lead.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, lead.id)}
                      className="cursor-grab active:cursor-grabbing rounded-none border border-border hover:border-primary/50 hover:shadow-md transition-all bg-background group"
                    >
                      <CardContent className="p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-sm leading-tight">{lead.company_name}</p>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={(e) => { e.stopPropagation(); setDeleteId(lead.id) }}
                              title="Delete lead"
                              className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive transition-all"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                            <GripVertical className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </div>
                        {lead.contact_person && (
                          <p className="text-xs text-muted-foreground">{lead.contact_person}</p>
                        )}
                        {lead.estimated_value > 0 && (
                          <p className="text-xs font-mono font-bold text-primary">
                            {currency} {lead.estimated_value.toLocaleString('en-IN')}
                          </p>
                        )}
                        <div className="flex gap-3">
                          {lead.phone && (
                            <a href={`tel:${lead.phone}`} onClick={e => e.stopPropagation()}
                              className="text-muted-foreground hover:text-primary transition-colors" title={lead.phone}>
                              <Phone className="h-3 w-3" />
                            </a>
                          )}
                          {lead.email && (
                            <a href={`mailto:${lead.email}`} onClick={e => e.stopPropagation()}
                              className="text-muted-foreground hover:text-primary transition-colors" title={lead.email}>
                              <Mail className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Add Lead Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title={`Add Lead — ${addingToStage}`}>
        <form onSubmit={handleAddLead} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Company Name *</label>
              <input
                required
                autoFocus
                value={form.company_name}
                onChange={e => setForm(p => ({ ...p, company_name: e.target.value }))}
                placeholder="Acme Technologies"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Contact Person</label>
              <input
                value={form.contact_person}
                onChange={e => setForm(p => ({ ...p, contact_person: e.target.value }))}
                placeholder="Rahul Sharma"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Est. Value (₹)</label>
              <input
                type="number"
                value={form.estimated_value}
                onChange={e => setForm(p => ({ ...p, estimated_value: e.target.value }))}
                placeholder="50000"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={e => setForm(p => ({ ...p, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground block mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                placeholder="rahul@acme.com"
                className="w-full border border-border bg-background px-3 py-2 text-sm rounded-none focus:outline-none focus:border-primary"
              />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <Button
              type="submit"
              disabled={saving || !form.company_name}
              className="flex-1 h-10 rounded-none bg-primary text-white font-bold uppercase tracking-widest"
            >
              {saving ? 'Saving...' : 'Add Lead'}
            </Button>
            <Button type="button" variant="outline" onClick={() => setShowModal(false)}
              className="h-10 px-5 rounded-none font-bold uppercase tracking-widest">
              Cancel
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteId}
        title="Delete Lead"
        message="Are you sure you want to permanently delete this lead?"
        danger
        confirmLabel="Yes, Delete"
        onConfirm={() => deleteId && handleDelete(deleteId)}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}
