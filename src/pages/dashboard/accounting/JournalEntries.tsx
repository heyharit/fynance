import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { toast } from '@/components/ui/Toast'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { Link } from 'react-router-dom'

type JournalEntry = {
  id: string
  entry_number: string
  entry_date: string
  description: string
  status: string
}

export function JournalEntries() {
  const { currentOrg } = useOrganization()
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (currentOrg) fetchEntries()
  }, [currentOrg])

  const fetchEntries = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('journal_entries')
      .select('*')
      .eq('organization_id', currentOrg!.id)
      .order('entry_date', { ascending: false })
    
    if (data) setEntries(data)
    setLoading(false)
  }

  const handlePostEntry = async (id: string) => {
    // This will trigger our Postgres Trigger validate_posted_journal_entry()
    // It will reject if Debits != Credits
    const { error } = await supabase
      .from('journal_entries')
      .update({ status: 'POSTED' })
      .eq('id', id)
    
    if (error) {
      toast('Failed to post entry: ' + error.message, 'error')
    } else {
      toast('Entry posted!', 'success')
      fetchEntries()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold tracking-tight">Journal Entries</h2>
        <Link to="/app/accounting/journals/new">
          <Button>Create Journal Entry</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Entries</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div>Loading entries...</div>
          ) : entries.length === 0 ? (
            <div className="text-muted-foreground text-center py-8">
              No journal entries found.
            </div>
          ) : (
            <div className="border border-border rounded-none overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th className="p-4 font-medium border-b">Number</th>
                    <th className="p-4 font-medium border-b">Date</th>
                    <th className="p-4 font-medium border-b">Description</th>
                    <th className="p-4 font-medium border-b">Status</th>
                    <th className="p-4 font-medium border-b">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map(entry => (
                    <tr key={entry.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="p-4 font-mono font-medium">{entry.entry_number}</td>
                      <td className="p-4">{entry.entry_date}</td>
                      <td className="p-4">{entry.description}</td>
                      <td className="p-4">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${entry.status === 'POSTED' ? 'bg-green-100 text-green-800 border-green-200' : 'bg-yellow-100 text-yellow-800 border-yellow-200'}`}>
                          {entry.status}
                        </span>
                      </td>
                      <td className="p-4">
                        {entry.status === 'DRAFT' && (
                          <Button variant="outline" size="sm" onClick={() => handlePostEntry(entry.id)}>
                            Post
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
