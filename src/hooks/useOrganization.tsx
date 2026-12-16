import { createContext, useContext, useEffect, useState } from 'react'
import { useAuth } from './useAuth'
import { supabase } from '@/lib/supabase'

export type Organization = {
  id: string
  name: string
  currency: string
  industry_type: 'GENERAL' | 'TEXTILE' | 'MANUFACTURING' | 'RETAIL' | 'SERVICE'
}

type OrgContextType = {
  currentOrg: Organization | null
  organizations: Organization[]
  setCurrentOrg: (org: Organization) => void
  loading: boolean
  refresh: () => Promise<void>
  myRole: string | null
}

const OrgContext = createContext<OrgContextType>({
  currentOrg: null,
  organizations: [],
  setCurrentOrg: () => {},
  loading: true,
  refresh: async () => {},
  myRole: null
})

export function OrganizationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [currentOrg, setCurrentOrg] = useState<Organization | null>(null)
  const [myRole, setMyRole] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const handleSetCurrentOrg = (org: Organization) => {
    const updated = { ...org }
    if (updated.currency === 'INR') {
      updated.currency = '₹'
    }
    setCurrentOrg(updated)
  }

  const fetchOrgs = async () => {
    if (!user) {
      setOrganizations([])
      setCurrentOrg(null)
      setMyRole(null)
      setLoading(false)
      return
    }

    if (!currentOrg) setLoading(true)
    const { data } = await supabase
      .from('organization_members')
      .select('role, organizations(id, name, currency, industry_type)')
      .eq('user_id', user.id)
    
    if (data) {
      const orgs = data.map(d => {
        const org = d.organizations as unknown as Organization
        const updatedOrg = { ...org }
        if (updatedOrg.currency === 'INR') {
          updatedOrg.currency = '₹'
        }
        return updatedOrg
      })
      setOrganizations(orgs)
      if (orgs.length > 0 && !currentOrg) {
        handleSetCurrentOrg(orgs[0])
      }
    }
    setLoading(false)
  }

  const fetchRole = async () => {
    if (currentOrg && user) {
      const { data } = await supabase
        .from('organization_members')
        .select('role')
        .eq('organization_id', currentOrg.id)
        .eq('user_id', user.id)
        .single()
      if (data) setMyRole(data.role)
    }
  }

  useEffect(() => {
    fetchOrgs()
  }, [user?.id])

  useEffect(() => {
    fetchRole()
  }, [currentOrg?.id, user?.id])

  return (
    <OrgContext.Provider value={{ currentOrg, organizations, setCurrentOrg: handleSetCurrentOrg, loading, refresh: fetchOrgs, myRole }}>
      {children}
    </OrgContext.Provider>
  )
}

export function useOrganization() {
  return useContext(OrgContext)
}
