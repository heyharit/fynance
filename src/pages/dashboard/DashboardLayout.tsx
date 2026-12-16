import { useState, useEffect } from 'react'
import { Link, Outlet, useNavigate, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useOrganization } from '@/hooks/useOrganization'
import { useTheme } from '@/hooks/useTheme'
import { supabase } from '@/lib/supabase'
import {
  Menu, Moon, Sun, Building2, LogOut, ChevronDown, Package, Users,
  Receipt, BookOpen, FileText, Briefcase, Activity, Settings,
  DownloadCloud, Kanban, MessageCircle, ShieldCheck, Bell, Calendar,
  GraduationCap, ClipboardList, Truck, RotateCcw, ArrowDownLeft,
  ArrowUpRight, Wallet, Scissors, Layers, Hammer, BarChart3,
  ShoppingBag, Scale, Factory
} from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { getTerms } from '@/lib/terminology'

// ─── Stable sidebar components defined OUTSIDE the layout component ──────────
// This is critical: if these were defined inside DashboardLayout, React would
// destroy and recreate them on every render, causing sidebar scroll to reset.

type SectionProps = {
  label: string
  icon?: React.FC<{ className?: string }>
  collapsed: boolean
}

function SidebarSection({ label, icon: Icon, collapsed }: SectionProps) {
  return (
    <div className={`pt-4 pb-1 px-3 text-[9px] font-black text-muted-foreground/60 uppercase tracking-widest flex items-center gap-1.5 ${
      collapsed ? 'justify-center' : ''
    }`}>
      {Icon && <Icon className="h-3 w-3 shrink-0" />}
      {!collapsed && <span>{label}</span>}
    </div>
  )
}

type NavItemProps = {
  to: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: any
  label: string
  collapsed: boolean
  onClick: () => void
}

function SidebarNavItem({ to, icon: Icon, label, collapsed, onClick }: NavItemProps) {
  const location = useLocation()
  const isActive = location.pathname === to || (to !== '/app' && location.pathname.startsWith(to))
  return (
    <Link
      to={to}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl px-3 py-2 transition-all text-sm ${
        isActive
          ? 'bg-primary/10 text-primary font-bold shadow-[0_0_15px_rgba(139,92,246,0.3)]'
          : 'text-foreground/80 hover:bg-white/10 hover:text-primary'
      }`}
      title={collapsed ? label : undefined}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  )
}

type NavLinksProps = {
  collapsed: boolean
  onNavClick: () => void
  isTextile: boolean
  T: ReturnType<typeof getTerms>
  myRole: string | null
}

function SidebarNavLinks({ collapsed, onNavClick, isTextile, T, myRole }: NavLinksProps) {
  const s = (label: string, icon?: React.FC<{ className?: string }>) => (
    <SidebarSection label={label} icon={icon} collapsed={collapsed} />
  )
  const n = (to: string, icon: any, label: string) => (
    <SidebarNavItem to={to} icon={icon} label={label} collapsed={collapsed} onClick={onNavClick} />
  )
  return (
    <>
      {s('Overview')}
      {n('/app', Activity, 'Dashboard')}
      {n('/app/academy', GraduationCap, 'Fynance Academy')}

      {s('Masters')}
      {n('/app/masters/godowns', Building2, T.godowns)}
      {n('/app/masters/units', Scale, 'Units of Measure')}
      {n('/app/masters/agents', Users, T.agents)}
      {n('/app/masters/transports', Truck, 'Transports')}
      {n('/app/crm/products', Package, T.products)}
      {n('/app/crm/customers', Users, T.customers)}
      {n('/app/purchases/vendors', Building2, T.vendors)}

      {s('Sales')}
      {n('/app/sales/orders', ClipboardList, 'Sales Orders')}
      {n('/app/sales/challans', Truck, 'Challans')}
      {n('/app/sales/invoices', Receipt, T.invoices)}
      {n('/app/sales/credit-notes', RotateCcw, 'Credit Notes')}
      {n('/app/sales/simple', ShoppingBag, 'Simple Sales')}
      {n('/app/crm/pipeline', Kanban, 'Sales Pipeline')}

      {s('Purchase')}
      {n('/app/purchases/orders', ClipboardList, 'Purchase Orders')}
      {n('/app/purchases/bills', Briefcase, 'Bills')}
      {n('/app/purchases/debit-notes', RotateCcw, 'Debit Notes')}

      {s('Payments')}
      {n('/app/payments/receipt', ArrowDownLeft, 'Receipt Voucher')}
      {n('/app/payments/payment', ArrowUpRight, 'Payment Voucher')}
      {n('/app/payments/all', Wallet, 'All Vouchers')}

      {s('Reports')}
      {n('/app/reports/daybook', FileText, 'Day Book')}
      {n('/app/reports/receivables', ArrowDownLeft, 'Outstanding Receivables')}
      {n('/app/reports/payables', ArrowUpRight, 'Outstanding Payables')}
      {n('/app/reports/bank-recon', BarChart3, 'Bank Reconciliation')}
      {n('/app/accounting/trial-balance', Activity, 'Trial Balance')}

      {s('Accounts')}
      {n('/app/accounting', BookOpen, 'Chart of Accounts')}
      {n('/app/accounting/journals', FileText, 'Journal Entries')}
      {n('/app/accounting/tally', DownloadCloud, 'Tally Bridge')}

      {s('Tax & GST')}
      {n('/app/tax/gstr1', FileText, 'GSTR-1 Outward')}
      {n('/app/tax/gstr2b', Activity, 'GSTR-2B Recon')}
      {n('/app/tax/itc', ShieldCheck, 'ITC Workbench')}
      {n('/app/tax/notices', Bell, 'Notice Register')}
      {n('/app/tax/tds/deductees', Users, 'TDS Deductees')}
      {n('/app/tax/tds/transactions', FileText, 'TDS Transactions')}
      {n('/app/tax/calendar', Calendar, 'Compliance Calendar')}

      {isTextile && (
        <>
          {s('Grey Section', Scissors)}
          {n('/app/textile/qualities', Package, 'Quality Master')}
          {n('/app/textile/grey-orders', ClipboardList, 'Grey Orders')}
          {n('/app/textile/grey-challans', Layers, 'Grey Challans')}
          {n('/app/textile/weaver-bills', Briefcase, 'Weaver Bills')}
          {n('/app/textile/weight-variation', Scale, 'Weight Variation')}
          {n('/app/textile/lr-entries', Truck, 'LR Entries')}

          {s('Mill / Job Work', Factory)}
          {n('/app/textile/mill', Factory, 'Mill Section')}
          {n('/app/textile/job-work', Hammer, 'Job Work')}
        </>
      )}

      {s('Automations')}
      {n('/app/automations/whatsapp', MessageCircle, 'WhatsApp API')}

      {['OWNER', 'ADMIN'].includes(myRole || '') && (
        <>
          {s('System')}
          {n('/app/settings', Settings, 'Workspace Settings')}
        </>
      )}
    </>
  )
}

// ─── Main Layout ─────────────────────────────────────────────────────────────

export function DashboardLayout() {
  const { user, loading: authLoading } = useAuth()
  const { currentOrg, organizations, setCurrentOrg, myRole } = useOrganization()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()

  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [isOrgDropdownOpen, setIsOrgDropdownOpen] = useState(false)

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) setIsMobileOpen(false)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  if (authLoading) return <div className="p-8 text-center">Checking authentication...</div>
  if (!user) return <Navigate to="/login" replace />

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  const handleNavClick = () => setIsMobileOpen(false)

  const isTextile = currentOrg?.industry_type === 'TEXTILE'
  const T = getTerms(currentOrg?.industry_type)

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">

      {/* Mobile overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        print:hidden z-50 flex flex-col transform bg-background border-r border-border transition-all duration-300 ease-out
        fixed inset-y-0 left-0 h-full
        lg:static lg:translate-x-0
        ${isMobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}
        ${isSidebarOpen ? 'lg:w-64' : 'lg:w-[72px]'}
      `}>
        <div className={`flex h-16 shrink-0 items-center px-4 border-b border-border bg-muted/10 ${!isSidebarOpen ? 'justify-center' : ''}`}>
          <Link to="/app" className="flex items-center gap-2 font-black tracking-tighter uppercase text-xl truncate" onClick={handleNavClick}>
            <Logo className="h-8 w-8 text-foreground shrink-0" />
            {isSidebarOpen && <span>Fynance</span>}
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-4 sleek-scrollbar">
          <nav className={`grid items-start gap-1 font-medium ${isSidebarOpen ? 'px-4' : 'px-3'}`}>
            <SidebarNavLinks
              collapsed={!isSidebarOpen}
              onNavClick={handleNavClick}
              isTextile={isTextile}
              T={T}
              myRole={myRole}
            />
          </nav>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden print:overflow-visible transition-all duration-300">
        <header className="print:hidden flex h-16 shrink-0 items-center justify-between gap-4 bg-background border-b border-border px-4 md:px-6">
          <div className="flex items-center gap-2">
            <button
              className="lg:hidden p-2 text-foreground hover:bg-muted/50 rounded-none transition-colors"
              onClick={() => setIsMobileOpen(true)}
            >
              <Menu className="h-6 w-6" />
            </button>
            <button
              className="hidden lg:flex p-2 text-foreground hover:bg-muted/50 rounded-none transition-colors"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setIsOrgDropdownOpen(!isOrgDropdownOpen)}
                className="flex items-center gap-2 p-2 text-sm font-bold bg-muted/30 border border-border rounded-none hover:bg-muted/50 transition-colors"
              >
                <Building2 className="h-4 w-4 text-primary shrink-0" />
                <span className="max-w-[120px] md:max-w-[150px] truncate">{currentOrg?.name}</span>
                <ChevronDown className="h-4 w-4 opacity-50 shrink-0" />
              </button>

              {isOrgDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-background border border-border shadow-2xl z-50 animate-in fade-in slide-in-from-top-2">
                  <div className="p-2 border-b border-border">
                    <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-2">Switch Workspace</p>
                    {organizations.map(org => (
                      <button
                        key={org.id}
                        onClick={() => { setCurrentOrg(org); setIsOrgDropdownOpen(false) }}
                        className={`w-full text-left px-4 py-2 text-sm hover:bg-muted ${org.id === currentOrg?.id ? 'font-bold text-primary' : ''}`}
                      >
                        {org.name}
                      </button>
                    ))}
                  </div>
                  <div className="p-2">
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 px-4 py-2 text-sm text-destructive hover:bg-destructive/10 font-bold uppercase tracking-widest"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto print:overflow-visible p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
