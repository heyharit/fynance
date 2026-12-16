import { useEffect, useState } from 'react'
import { Command } from 'cmdk'
import { useNavigate } from 'react-router-dom'
import { Search, FileText, Users, Receipt, Building2, BookOpen } from 'lucide-react'
import './CommandMenu.css' // We will add minimal CSS for styling

export function CommandMenu() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  const runCommand = (command: () => void) => {
    setOpen(false)
    command()
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[20vh] bg-black/50 backdrop-blur-sm transition-all" onClick={() => setOpen(false)}>
      <div className="w-full max-w-lg glass-card rounded-2xl shadow-2xl overflow-hidden border border-white/20 animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
        <Command>
          <div className="flex items-center border-b border-white/10 px-4">
            <Search className="h-5 w-5 text-muted-foreground mr-2" />
            <Command.Input 
              placeholder="Type a command or search..." 
              autoFocus
              className="flex h-14 w-full bg-transparent outline-none placeholder:text-muted-foreground text-foreground"
            />
          </div>
          
          <Command.List className="max-h-[300px] overflow-y-auto p-2">
            <Command.Empty className="p-4 text-center text-sm text-muted-foreground">No results found.</Command.Empty>
            
            <Command.Group heading="Quick Actions" className="px-2 py-1 text-xs font-semibold text-muted-foreground/70 uppercase tracking-wider">
              <Command.Item onSelect={() => runCommand(() => navigate('/app/sales/invoices/new'))} className="cmdk-item">
                <Receipt className="h-4 w-4 mr-2" /> Create Invoice
              </Command.Item>
              <Command.Item onSelect={() => runCommand(() => navigate('/app/purchases/bills/new'))} className="cmdk-item">
                <Building2 className="h-4 w-4 mr-2" /> Create Bill
              </Command.Item>
              <Command.Item onSelect={() => runCommand(() => navigate('/app/accounting/journals/new'))} className="cmdk-item">
                <FileText className="h-4 w-4 mr-2" /> Post Journal Entry
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Navigation" className="px-2 pt-4 py-1 text-xs font-semibold text-muted-foreground/70 uppercase tracking-wider">
              <Command.Item onSelect={() => runCommand(() => navigate('/app'))} className="cmdk-item">
                Dashboard Overview
              </Command.Item>
              <Command.Item onSelect={() => runCommand(() => navigate('/app/crm/customers'))} className="cmdk-item">
                <Users className="h-4 w-4 mr-2" /> Customers
              </Command.Item>
              <Command.Item onSelect={() => runCommand(() => navigate('/app/accounting/trial-balance'))} className="cmdk-item">
                <BookOpen className="h-4 w-4 mr-2" /> Trial Balance
              </Command.Item>
              <Command.Item onSelect={() => runCommand(() => navigate('/app/settings'))} className="cmdk-item">
                Settings
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  )
}
