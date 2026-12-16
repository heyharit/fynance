import { useState } from 'react'
import { toast } from '@/components/ui/Toast'
import { Outlet } from 'react-router-dom'
import { useOrganization } from '@/hooks/useOrganization'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'

export function OrganizationGuard() {
  const { currentOrg, loading, refresh } = useOrganization()
  const [orgName, setOrgName] = useState('')
  const [creating, setCreating] = useState(false)

  const [joinOrgId, setJoinOrgId] = useState('')
  const [joinPasscode, setJoinPasscode] = useState('')
  const [activeTab, setActiveTab] = useState<'create' | 'join'>('create')

  if (loading) return <div className="p-8 text-center animate-pulse">Loading workspace...</div>

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    const { error } = await supabase.rpc('create_organization', { org_name: orgName })
    if (error) toast('Error creating workspace: ' + error.message, 'error')
    else await refresh()
    setCreating(false)
  }

  const handleJoinOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    const { error } = await supabase.rpc('join_organization', { p_org_id: joinOrgId, p_join_code: joinPasscode })
    if (error) toast('Error joining workspace: ' + error.message, 'error')
    else await refresh()
    setCreating(false)
  }

  if (!currentOrg) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center animate-in zoom-in duration-500">
        <Card className="w-full max-w-md glass-card border-white/20 p-8 shadow-[0_0_50px_rgba(139,92,246,0.3)]">
          <CardHeader className="text-center pb-6">
            <CardTitle className="text-4xl font-black tracking-tighter text-gradient">Fynance</CardTitle>
            <p className="text-sm font-semibold text-muted-foreground mt-4">
              Get started by setting up your workspace.
            </p>
          </CardHeader>
          
          <div className="flex gap-2 mb-6 bg-white/5 p-1 rounded-xl border border-white/10">
            <button 
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'create' ? 'bg-primary text-white shadow-lg' : 'text-muted-foreground hover:bg-white/10'}`}
              onClick={() => setActiveTab('create')}
            >
              Create New
            </button>
            <button 
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'join' ? 'bg-primary text-white shadow-lg' : 'text-muted-foreground hover:bg-white/10'}`}
              onClick={() => setActiveTab('join')}
            >
              Join Existing
            </button>
          </div>

          <CardContent>
            {activeTab === 'create' ? (
              <form onSubmit={handleCreateOrg} className="space-y-6 animate-in fade-in slide-in-from-left-4">
                <Input 
                  placeholder="Company Name" 
                  value={orgName} 
                  onChange={e => setOrgName(e.target.value)} 
                  required
                  className="bg-white/10 border-white/20 h-12 rounded-xl text-lg px-4 focus:ring-primary focus:border-primary transition-all placeholder:text-muted-foreground/50"
                />
                <Button type="submit" className="w-full h-12 rounded-xl text-md font-bold shadow-[0_0_20px_rgba(139,92,246,0.4)] hover:shadow-[0_0_30px_rgba(139,92,246,0.6)] transition-all" disabled={creating}>
                  {creating ? 'Creating...' : 'Create Workspace'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleJoinOrg} className="space-y-4 animate-in fade-in slide-in-from-right-4">
                <Input 
                  placeholder="Workspace ID (Ask your admin)" 
                  value={joinOrgId} 
                  onChange={e => setJoinOrgId(e.target.value)} 
                  required
                  className="bg-white/10 border-white/20 h-12 rounded-xl text-md font-mono px-4 focus:ring-primary focus:border-primary transition-all placeholder:text-muted-foreground/50 placeholder:font-sans"
                />
                <Input 
                  placeholder="Secret Passcode" 
                  value={joinPasscode} 
                  onChange={e => setJoinPasscode(e.target.value)} 
                  required
                  className="bg-white/10 border-white/20 h-12 rounded-xl text-md font-mono px-4 focus:ring-primary focus:border-primary transition-all placeholder:text-muted-foreground/50 placeholder:font-sans"
                />
                <Button type="submit" className="w-full h-12 rounded-xl text-md font-bold mt-2 shadow-[0_0_20px_rgba(139,92,246,0.4)] hover:shadow-[0_0_30px_rgba(139,92,246,0.6)] transition-all" disabled={creating}>
                  {creating ? 'Joining...' : 'Join Workspace'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  return <Outlet />
}


