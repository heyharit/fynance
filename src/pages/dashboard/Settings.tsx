import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useOrganization } from '@/hooks/useOrganization'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/LabelCard'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Users, KeyRound, ShieldAlert, Percent, Plus, Trash2, Settings2 as Settings2Icon } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import { ConfirmDialog } from '@/components/ui/Modal'

type Member = {
  user_id: string
  role: string
  email: string
}

type TaxRate = {
  id: string
  name: string
  rate: number
}

export function Settings() {
  const { currentOrg, refresh } = useOrganization()
  const [members, setMembers] = useState<Member[]>([])
  const [taxRates, setTaxRates] = useState<TaxRate[]>([])
  const [joinCode, setJoinCode] = useState<string>('******')
  const [loading, setLoading] = useState(true)
  const [userRole, setUserRole] = useState<string>('MEMBER')
  
  const [newTaxName, setNewTaxName] = useState('')
  const [newTaxRate, setNewTaxRate] = useState('')
  const [taxError, setTaxError] = useState('')
  const [industryType, setIndustryType] = useState('GENERAL')
  const [savingOrg, setSavingOrg] = useState(false)

  // Confirm dialog state
  const [confirmState, setConfirmState] = useState<{
    open: boolean; title: string; message: string; danger?: boolean; onConfirm: () => void
  }>({ open: false, title: '', message: '', onConfirm: () => {} })

  useEffect(() => {
    if (currentOrg) fetchSettings()
  }, [currentOrg])

  const fetchSettings = async () => {
    setLoading(true)
    
    // 1. Get my role
    const { data: { user } } = await supabase.auth.getUser()
    const { data: myMember } = await supabase
      .from('organization_members')
      .select('role')
      .eq('organization_id', currentOrg!.id)
      .eq('user_id', user!.id)
      .single()
      
    if (myMember) setUserRole(myMember.role)

    // 2. If Admin/Owner, get the join code
    if (myMember && ['OWNER', 'ADMIN'].includes(myMember.role)) {
      const { data: orgData } = await supabase
        .from('organizations')
        .select('join_code, industry_type')
        .eq('id', currentOrg!.id)
        .single()
      if (orgData) {
        setJoinCode(orgData.join_code)
        setIndustryType(orgData.industry_type ?? 'GENERAL')
      }
    }

    // 3. Get members using the secure RPC
    const { data: membersData } = await supabase
      .rpc('get_organization_members_with_email', { p_org_id: currentOrg!.id })

    if (membersData) {
      setMembers(membersData.map((m: any) => ({
        user_id: m.user_id,
        role: m.role,
        email: m.email ? m.email.split('@')[0] : 'User ' + m.user_id.substring(0, 8)
      })))
    }
    
    // 4. Get Tax Rates
    await fetchTaxRates()
    
    setLoading(false)
  }

  const fetchTaxRates = async () => {
    const { data } = await supabase
      .from('tax_rates')
      .select('*')
      .eq('organization_id', currentOrg!.id)
      .order('rate', { ascending: true })
    if (data) setTaxRates(data)
  }

  const saveOrgSettings = async () => {
    if (!currentOrg) return
    setSavingOrg(true)
    const { error } = await supabase.from('organizations').update({ industry_type: industryType }).eq('id', currentOrg.id)
    if (error) toast('Failed to save: ' + error.message, 'error')
    else {
      toast('Organisation settings saved!', 'success')
      await refresh() // re-fetch org so sidebar updates immediately
    }
    setSavingOrg(false)
  }

  const handleRotateCode = async () => {
    setConfirmState({
      open: true, title: 'Rotate Join Code', danger: true,
      message: 'Are you sure? All existing invite links will stop working immediately.',
      onConfirm: async () => {
        const { data, error } = await supabase.rpc('rotate_join_code', { p_org_id: currentOrg!.id })
        if (error) toast(error.message, 'error')
        else { setJoinCode(data); toast('Join code rotated!', 'success') }
        setConfirmState(p => ({ ...p, open: false }))
      }
    })
  }

  const handleUpdateRole = async (userId: string, newRole: string) => {
    const { error } = await supabase.rpc('update_member_role', { 
      p_org_id: currentOrg!.id, 
      p_user_id: userId, 
      p_new_role: newRole 
    })
    if (error) { toast('Error updating role: ' + error.message, 'error') }
    else { toast('Role updated!', 'success'); await fetchSettings() }
  }

  const handleRemoveMember = async (userId: string) => {
    setConfirmState({
      open: true, title: 'Remove Member', danger: true,
      message: 'Are you sure you want to remove this member from the workspace?',
      onConfirm: async () => {
        const { error } = await supabase.rpc('remove_member', { 
          p_org_id: currentOrg!.id, 
          p_user_id: userId 
        })
        if (error) { toast('Error removing member: ' + error.message, 'error') }
        else { toast('Member removed', 'success'); await fetchSettings() }
        setConfirmState(p => ({ ...p, open: false }))
      }
    })
  }

  const handleAddTax = async (e: React.FormEvent) => {
    e.preventDefault()
    setTaxError('')
    if (!newTaxName.trim() || !newTaxRate) return
    
    const { error } = await supabase.from('tax_rates').insert({
      organization_id: currentOrg!.id,
      name: newTaxName.trim(),
      rate: parseFloat(newTaxRate)
    })
    
    if (error) {
      setTaxError(error.message.includes('unique') ? 'Tax rate name already exists.' : error.message)
    } else {
      setNewTaxName('')
      setNewTaxRate('')
      fetchTaxRates()
    }
  }

  const handleDeleteTax = async (id: string) => {
    setConfirmState({
      open: true, title: 'Delete Tax Rate', danger: true,
      message: 'Delete this tax rate? It may be linked to existing products.',
      onConfirm: async () => {
        await supabase.from('tax_rates').delete().eq('id', id)
        toast('Tax rate deleted', 'success')
        fetchTaxRates()
        setConfirmState(p => ({ ...p, open: false }))
      }
    })
  }

  if (loading) return <div>Loading settings...</div>

  return (
    <>
    <div className="space-y-8 max-w-6xl pb-20">
      <div>
        <h2 className="text-3xl font-black tracking-tighter uppercase">Workspace Settings</h2>
        <p className="text-muted-foreground mt-1">Manage {currentOrg?.name} configuration and access.</p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        {/* Invite Code Card */}
        <Card className="border-border shadow-none rounded-none">
          <CardHeader className="bg-muted/30 border-b border-border">
            <CardTitle className="flex items-center gap-2 font-black uppercase tracking-widest text-sm">
              <KeyRound className="h-4 w-4" />
              Access Code
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {['OWNER', 'ADMIN'].includes(userRole) ? (
              <div className="space-y-6">
                <p className="text-sm text-muted-foreground">
                  Give these details to your employees so they can join this workspace.
                </p>
                <div className="bg-background p-4 border border-border font-mono text-sm space-y-2">
                  <div className="flex justify-between items-center border-b border-border pb-2">
                    <span className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Workspace ID</span> 
                    <span className="truncate ml-4">{currentOrg?.id}</span>
                  </div>
                  <div className="flex justify-between items-center pt-2">
                    <span className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Passcode</span> 
                    <span className="text-primary font-black text-xl">{joinCode}</span>
                  </div>
                </div>
                <Button variant="outline" onClick={handleRotateCode} className="w-full border-border rounded-none uppercase font-bold tracking-widest text-xs h-12">
                  Generate New Code
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-6 text-center">
                <ShieldAlert className="h-12 w-12 text-muted-foreground/50 mb-2" />
                <p className="text-sm text-muted-foreground">Only Admins can view or change the invite code.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Industry Type Card */}
        {['OWNER', 'ADMIN'].includes(userRole) && (
          <Card className="border-border shadow-none rounded-none md:col-span-2">
            <CardHeader className="bg-muted/30 border-b border-border">
              <CardTitle className="flex items-center gap-2 font-black uppercase tracking-widest text-sm">
                <Settings2Icon className="h-4 w-4" />
                Organisation Type
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="max-w-sm space-y-4">
                <p className="text-sm text-muted-foreground">
                  Choose your business type to unlock industry-specific modules. Setting to <strong>Textile</strong> unlocks Grey Section, Mill Section, Job Work, and Embroidery modules in the sidebar.
                </p>
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest mb-1">Industry Type</label>
                  <select value={industryType} onChange={e => setIndustryType(e.target.value)}
                    className="w-full border-2 border-border bg-background px-3 py-2.5 text-sm rounded-none focus:outline-none focus:border-primary font-medium">
                    <option value="GENERAL">General Business</option>
                    <option value="TEXTILE">Textile / Fabric</option>
                    <option value="MANUFACTURING">Manufacturing</option>
                    <option value="RETAIL">Retail / Shop</option>
                    <option value="SERVICE">Service Industry</option>
                  </select>
                </div>
                <Button onClick={saveOrgSettings} disabled={savingOrg}
                  className="h-11 px-6 rounded-none bg-primary text-white font-black uppercase tracking-widest text-xs">
                  {savingOrg ? 'Saving…' : 'Save Organisation Settings'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tax Rates Management */}
        <Card className="border-border shadow-none rounded-none">
          <CardHeader className="bg-muted/30 border-b border-border">
            <CardTitle className="flex items-center gap-2 font-black uppercase tracking-widest text-sm">
              <Percent className="h-4 w-4" />
              Tax Rates
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-6">
              <p className="text-sm text-muted-foreground">
                Define the tax percentages (e.g. GST, VAT) for your products and invoices.
              </p>
              
              <form onSubmit={handleAddTax} className="flex items-end gap-2">
                <div className="flex-1 space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Name (e.g. IGST 18%)</label>
                  <Input value={newTaxName} onChange={e => setNewTaxName(e.target.value)} required className="h-10 rounded-none border-border" />
                </div>
                <div className="w-24 space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Rate (%)</label>
                  <Input type="number" step="0.01" value={newTaxRate} onChange={e => setNewTaxRate(e.target.value)} required className="h-10 rounded-none border-border" />
                </div>
                <Button type="submit" className="h-10 rounded-none px-4"><Plus className="h-4 w-4" /></Button>
              </form>
              
              {taxError && <p className="text-destructive text-sm font-bold">{taxError}</p>}

              <div className="border border-border">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/30 text-muted-foreground">
                    <tr>
                      <th className="p-3 font-bold uppercase tracking-widest text-[10px]">Name</th>
                      <th className="p-3 font-bold uppercase tracking-widest text-[10px]">Rate</th>
                      <th className="p-3 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {taxRates.length === 0 ? (
                      <tr><td colSpan={3} className="p-4 text-center text-muted-foreground text-xs font-bold uppercase">No tax rates defined.</td></tr>
                    ) : (
                      taxRates.map(t => (
                        <tr key={t.id} className="hover:bg-muted/10">
                          <td className="p-3 font-medium">{t.name}</td>
                          <td className="p-3 font-mono">{t.rate}%</td>
                          <td className="p-3 text-right">
                            <button onClick={() => handleDeleteTax(t.id)} className="text-muted-foreground hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Team Members */}
        <Card className="border-border shadow-none rounded-none md:col-span-2">
          <CardHeader className="bg-muted/30 border-b border-border">
            <CardTitle className="flex items-center gap-2 font-black uppercase tracking-widest text-sm">
              <Users className="h-4 w-4" />
              Team Members
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/30 text-muted-foreground border-b border-border">
                  <tr>
                    <th className="p-4 font-bold uppercase tracking-widest text-[10px]">User</th>
                    <th className="p-4 font-bold uppercase tracking-widest text-[10px]">Role</th>
                    <th className="p-4 font-bold uppercase tracking-widest text-[10px] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {members.map(m => (
                    <tr key={m.user_id} className="hover:bg-muted/10 transition-colors">
                      <td className="p-4 font-mono">{m.email}</td>
                      <td className="p-4">
                        {['OWNER', 'ADMIN'].includes(userRole) && m.role !== 'OWNER' ? (
                          <select 
                            value={m.role}
                            onChange={(e) => handleUpdateRole(m.user_id, e.target.value)}
                            className="bg-transparent border border-border text-[10px] font-black uppercase tracking-widest px-2 py-1 outline-none focus:border-primary transition-all cursor-pointer"
                          >
                            <option value="ADMIN">Admin</option>
                            <option value="ACCOUNTANT">Accountant</option>
                            <option value="VIEWER">Viewer</option>
                          </select>
                        ) : (
                          <span className={`px-2 py-1 text-[10px] font-black uppercase tracking-widest border inline-block ${
                            m.role === 'OWNER' ? 'bg-primary/10 text-primary border-primary/20' : 
                            m.role === 'ADMIN' ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' : 
                            'bg-muted/50 text-muted-foreground border-border'
                          }`}>
                            {m.role}
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                         {['OWNER', 'ADMIN'].includes(userRole) && m.role !== 'OWNER' && (
                           <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleRemoveMember(m.user_id)}
                            className="text-destructive hover:bg-destructive/10 rounded-none uppercase font-bold text-[10px] tracking-widest h-8"
                           >
                             Remove
                           </Button>
                         )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>

    <ConfirmDialog
      open={confirmState.open}
      title={confirmState.title}
      message={confirmState.message}
      danger={confirmState.danger}
      confirmLabel="Yes, Proceed"
      onConfirm={confirmState.onConfirm}
      onCancel={() => setConfirmState(p => ({ ...p, open: false }))}
    />
    </>
  )
}
