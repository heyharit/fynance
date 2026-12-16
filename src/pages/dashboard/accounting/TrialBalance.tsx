import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardContent } from '@/components/ui/LabelCard'

type Balance = {
  account_id: string
  code: string
  name: string
  type: string
  total_debit: number
  total_credit: number
}

export function TrialBalance() {
  const { currentOrg } = useOrganization()
  const [balances, setBalances] = useState<Balance[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (currentOrg) fetchTrialBalance()
  }, [currentOrg])

  const fetchTrialBalance = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('account_balances')
      .select('*')
      .eq('organization_id', currentOrg!.id)
      .order('code')
    
    if (data) setBalances(data)
    setLoading(false)
  }

  const grandDebit = balances.reduce((sum, b) => sum + b.total_debit, 0)
  const grandCredit = balances.reduce((sum, b) => sum + b.total_credit, 0)
  const isBalanced = Math.abs(grandDebit - grandCredit) < 0.01

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold tracking-tight">Trial Balance</h2>
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          Status: 
          {isBalanced ? (
            <span className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 px-2 py-0.5 rounded-full font-medium text-xs">Balanced</span>
          ) : (
            <span className="bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-medium text-xs">Unbalanced</span>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div>Calculating...</div>
          ) : (
            <div className="border border-border rounded-none overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th className="p-4 font-medium border-b">Code</th>
                    <th className="p-4 font-medium border-b">Account</th>
                    <th className="p-4 font-medium border-b">Type</th>
                    <th className="p-4 font-medium border-b text-right">Debit</th>
                    <th className="p-4 font-medium border-b text-right">Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.map(b => (
                    <tr key={b.account_id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="p-4 font-mono font-medium">{b.code}</td>
                      <td className="p-4">{b.name}</td>
                      <td className="p-4 text-xs text-muted-foreground uppercase">{b.type}</td>
                      <td className="p-4 text-right font-mono">{b.total_debit > 0 ? b.total_debit.toFixed(2) : '-'}</td>
                      <td className="p-4 text-right font-mono">{b.total_credit > 0 ? b.total_credit.toFixed(2) : '-'}</td>
                    </tr>
                  ))}
                  
                  {/* Totals Row */}
                  <tr className="bg-muted/30 font-bold border-t-2 border-primary/20">
                    <td colSpan={3} className="p-4 text-right uppercase tracking-wider text-xs">Total</td>
                    <td className="p-4 text-right font-mono text-primary">{grandDebit.toFixed(2)}</td>
                    <td className="p-4 text-right font-mono text-primary">{grandCredit.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
