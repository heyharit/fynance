import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'

type Account = {
  id: string
  code: string
  name: string
  type: string
  parent_id?: string
}

export function ChartOfAccounts() {
  const { currentOrg } = useOrganization()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (currentOrg) {
      fetchAccounts()
    }
  }, [currentOrg])

  const fetchAccounts = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('accounts')
      .select('*')
      .eq('organization_id', currentOrg!.id)
      .order('code', { ascending: true })
    
    if (data) {
      setAccounts(data)
    }
    setLoading(false)
  }

  // Pre-seed some default accounts if none exist for demo purposes.
  // In a real application this would be part of organization creation.
  const seedAccounts = async () => {
    if (!currentOrg) return
    const defaultAccounts = [
      { organization_id: currentOrg.id, code: '1000', name: 'Cash', type: 'ASSET' },
      { organization_id: currentOrg.id, code: '1200', name: 'Accounts Receivable', type: 'ASSET' },
      { organization_id: currentOrg.id, code: '2000', name: 'Accounts Payable', type: 'LIABILITY' },
      { organization_id: currentOrg.id, code: '3000', name: 'Owner Equity', type: 'EQUITY' },
      { organization_id: currentOrg.id, code: '4000', name: 'Sales Revenue', type: 'REVENUE' },
      { organization_id: currentOrg.id, code: '5000', name: 'General Expenses', type: 'EXPENSE' },
    ]
    await supabase.from('accounts').insert(defaultAccounts)
    fetchAccounts()
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold tracking-tight">Chart of Accounts</h2>
        {accounts.length === 0 && !loading && (
          <button 
            onClick={seedAccounts}
            className="bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2 rounded-md text-sm font-medium"
          >
            Seed Default Accounts
          </button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Accounts</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div>Loading accounts...</div>
          ) : accounts.length === 0 ? (
            <div className="text-muted-foreground text-center py-8">
              No accounts found. Seed defaults to get started.
            </div>
          ) : (
            <div className="border border-border rounded-none overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th className="p-4 font-medium border-b">Code</th>
                    <th className="p-4 font-medium border-b">Name</th>
                    <th className="p-4 font-medium border-b">Type</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map(acc => (
                    <tr key={acc.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="p-4 font-mono">{acc.code}</td>
                      <td className="p-4 font-medium">{acc.name}</td>
                      <td className="p-4">
                        <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold">
                          {acc.type}
                        </span>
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
