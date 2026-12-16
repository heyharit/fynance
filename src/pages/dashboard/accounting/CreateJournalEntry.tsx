import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { toast } from '@/components/ui/Toast'

type Account = { id: string, code: string, name: string, type: string }
type JournalLine = { account_id: string, description: string, debit: number, credit: number }

export function CreateJournalEntry() {
  const navigate = useNavigate()
  const { currentOrg } = useOrganization()
  
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0])
  const [description, setDescription] = useState('')
  const [lines, setLines] = useState<JournalLine[]>([
    { account_id: '', description: '', debit: 0, credit: 0 },
    { account_id: '', description: '', debit: 0, credit: 0 }
  ])

  useEffect(() => {
    if (currentOrg) {
      supabase.from('accounts').select('*').eq('organization_id', currentOrg.id).order('code')
        .then(res => {
          if (res.data) setAccounts(res.data)
          setLoading(false)
        })
    }
  }, [currentOrg])

  const addLine = () => setLines([...lines, { account_id: '', description: '', debit: 0, credit: 0 }])

  const updateLine = (index: number, field: keyof JournalLine, value: any) => {
    const newLines = [...lines]
    newLines[index] = { ...newLines[index], [field]: value }
    // If setting debit > 0, clear credit, and vice-versa (convenience)
    if (field === 'debit' && value > 0) newLines[index].credit = 0
    if (field === 'credit' && value > 0) newLines[index].debit = 0
    setLines(newLines)
  }

  const removeLine = (index: number) => setLines(lines.filter((_, i) => i !== index))

  const totalDebit = lines.reduce((sum, line) => sum + (line.debit || 0), 0)
  const totalCredit = lines.reduce((sum, line) => sum + (line.credit || 0), 0)
  const isBalanced = totalDebit === totalCredit && totalDebit > 0

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg || !description) { toast('Fill in a description first', 'warning'); return }
    if (!isBalanced) { toast('Debits and Credits must balance.', 'warning'); return }
    if (lines.some(l => !l.account_id)) { toast('All lines must have an account selected.', 'warning'); return }

    setSaving(true)
    try {
      const { error } = await supabase.rpc('create_journal_entry', {
        p_org_id: currentOrg.id,
        p_date: entryDate,
        p_description: description,
        p_lines: lines
      })
      if (error) throw error
      toast('Journal entry posted!', 'success')
      navigate('/app/accounting/journals')
    } catch (err: any) {
      toast('Transaction failed: ' + err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div>Loading...</div>

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold tracking-tight">New Journal Entry</h2>
      </div>

      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSave} className="space-y-6">
            
            <div className="flex gap-4">
              <div className="space-y-2 flex-1">
                <label className="text-sm font-medium">Description / Memo</label>
                <Input value={description} onChange={e => setDescription(e.target.value)} required placeholder="E.g., Monthly office rent" />
              </div>
              <div className="space-y-2 w-48">
                <label className="text-sm font-medium">Entry Date</label>
                <Input type="date" value={entryDate} onChange={e => setEntryDate(e.target.value)} required />
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-medium border-b pb-2">Entry Lines</h3>
              
              <div className="grid grid-cols-12 gap-2 text-sm font-semibold text-muted-foreground mb-2">
                <div className="col-span-4">Account</div>
                <div className="col-span-4">Description</div>
                <div className="col-span-2 text-right">Debit</div>
                <div className="col-span-2 text-right pr-8">Credit</div>
              </div>

              {lines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-start">
                  <div className="col-span-4">
                    <select 
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={line.account_id}
                      onChange={e => updateLine(idx, 'account_id', e.target.value)}
                      required
                    >
                      <option value="">Select account...</option>
                      {accounts.map(a => <option key={a.id} value={a.id}>{a.code} - {a.name} ({a.type})</option>)}
                    </select>
                  </div>
                  <div className="col-span-4">
                    <Input value={line.description} onChange={e => updateLine(idx, 'description', e.target.value)} placeholder="Line description..." />
                  </div>
                  <div className="col-span-2">
                    <Input type="number" step="0.01" min="0" value={line.debit || ''} onChange={e => updateLine(idx, 'debit', parseFloat(e.target.value) || 0)} className="text-right" />
                  </div>
                  <div className="col-span-2 relative">
                    <Input type="number" step="0.01" min="0" value={line.credit || ''} onChange={e => updateLine(idx, 'credit', parseFloat(e.target.value) || 0)} className="text-right pr-10" />
                    <button type="button" onClick={() => removeLine(idx)} className="absolute right-2 top-2 text-muted-foreground hover:text-destructive">
                      ✕
                    </button>
                  </div>
                </div>
              ))}
              <Button type="button" variant="outline" onClick={addLine} className="mt-2 text-xs h-8">
                + Add Line
              </Button>
            </div>

            <div className="border-t pt-4 flex justify-end gap-12">
              <div className="text-right">
                <div className="text-sm font-medium text-muted-foreground">Total Debit</div>
                <div className="text-xl font-mono">{currentOrg?.currency} {totalDebit.toFixed(2)}</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-medium text-muted-foreground">Total Credit</div>
                <div className={`text-xl font-mono ${!isBalanced && totalDebit > 0 ? 'text-destructive' : ''}`}>
                  {currentOrg?.currency} {totalCredit.toFixed(2)}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => navigate('/accounting/journals')}>Cancel</Button>
              <Button type="submit" disabled={saving || !isBalanced}>
                {saving ? 'Processing...' : 'Post Journal Entry'}
              </Button>
            </div>

          </form>
        </CardContent>
      </Card>
    </div>
  )
}
