import { Card, CardContent } from '@/components/ui/LabelCard'
import { 
  BookOpen, Rocket, Users, FileText, Wallet, Zap, ShieldCheck, 
  BarChart3, MessageCircle, RefreshCw, ArrowRight, ArrowDown
} from 'lucide-react'

export function FynanceAcademy() {
  return (
    <div className="pb-16 space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* ── Header ── */}
      <div className="relative overflow-hidden border border-border bg-primary/5 p-8 lg:p-12">
        <div className="relative max-w-3xl">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-primary mb-4 flex items-center gap-2">
            <BookOpen className="h-4 w-4" /> Fynance Academy
          </p>
          <h1 className="text-4xl lg:text-6xl font-black tracking-tighter uppercase leading-none mb-4">
            How it all <br />works together.
          </h1>
          <p className="text-muted-foreground text-lg font-medium leading-relaxed">
            Forget boring manuals. This is the ultimate visual guide to running your business on Fynance. See exactly how a lead turns into cash, and how that cash turns into compliance.
          </p>
        </div>
      </div>

      {/* ── 1. The Money Pipeline ── */}
      <div>
        <div className="mb-6">
          <h2 className="text-2xl font-black uppercase tracking-widest flex items-center gap-3">
            <Rocket className="h-6 w-6 text-primary" /> 1. The Money Pipeline
          </h2>
          <p className="text-muted-foreground mt-1">The journey of a single sale, from first contact to money in the bank.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative">
          {/* Connector Line (Desktop) */}
          <div className="hidden md:block absolute top-1/2 left-0 right-0 h-1 bg-border -translate-y-1/2 z-0" />

          {/* Step 1 */}
          <div className="relative z-10 bg-background border-2 border-border p-6 hover:border-blue-500 hover:-translate-y-1 transition-all group">
            <div className="h-12 w-12 bg-blue-500/10 border-2 border-blue-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Users className="h-6 w-6 text-blue-500" />
            </div>
            <h3 className="font-black uppercase tracking-widest text-sm mb-2">1. CRM Lead</h3>
            <p className="text-xs text-muted-foreground">Add a prospect in the Sales Pipeline. Drag them to "WON" when they agree to buy.</p>
            <div className="mt-4 text-[9px] font-black uppercase bg-muted/50 p-2 inline-block">No Accounting impact yet</div>
          </div>

          {/* Step 2 */}
          <div className="relative z-10 bg-background border-2 border-border p-6 hover:border-indigo-500 hover:-translate-y-1 transition-all group">
            <div className="h-12 w-12 bg-indigo-500/10 border-2 border-indigo-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <FileText className="h-6 w-6 text-indigo-500" />
            </div>
            <h3 className="font-black uppercase tracking-widest text-sm mb-2">2. Create Invoice</h3>
            <p className="text-xs text-muted-foreground">Convert the lead to a Customer and generate a GST Invoice adding your Products.</p>
            <div className="mt-4 text-[9px] font-black uppercase bg-muted/50 p-2 inline-block">Status: DRAFT</div>
          </div>

          {/* Step 3 */}
          <div className="relative z-10 bg-background border-2 border-primary p-6 hover:-translate-y-1 transition-all group shadow-[4px_4px_0_0_hsl(var(--primary))]">
            <div className="h-12 w-12 bg-primary/10 border-2 border-primary flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Zap className="h-6 w-6 text-primary" />
            </div>
            <h3 className="font-black uppercase tracking-widest text-sm mb-2">3. Post Invoice</h3>
            <p className="text-xs text-muted-foreground">The magic happens. Fynance auto-creates Journal Entries in the background.</p>
            <div className="mt-4 text-[9px] font-bold text-primary bg-primary/10 p-2 flex flex-col gap-1">
              <span>+ DR Accounts Rec.</span>
              <span>- CR Sales Revenue</span>
              <span>- CR GST Payable</span>
            </div>
          </div>

          {/* Step 4 */}
          <div className="relative z-10 bg-background border-2 border-border p-6 hover:border-green-500 hover:-translate-y-1 transition-all group">
            <div className="h-12 w-12 bg-green-500/10 border-2 border-green-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <MessageCircle className="h-6 w-6 text-green-500" />
            </div>
            <h3 className="font-black uppercase tracking-widest text-sm mb-2">4. WhatsApp</h3>
            <p className="text-xs text-muted-foreground">If enabled, the WhatsApp Engine instantly texts the PDF link to your customer.</p>
            <div className="mt-4 text-[9px] font-black uppercase bg-green-500/10 text-green-600 p-2 inline-block">100% Automated</div>
          </div>

          {/* Step 5 */}
          <div className="relative z-10 bg-background border-2 border-border p-6 hover:border-emerald-500 hover:-translate-y-1 transition-all group">
            <div className="h-12 w-12 bg-emerald-500/10 border-2 border-emerald-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Wallet className="h-6 w-6 text-emerald-500" />
            </div>
            <h3 className="font-black uppercase tracking-widest text-sm mb-2">5. Get Paid</h3>
            <p className="text-xs text-muted-foreground">Mark invoice as PAID. Cash balance goes up, Receivables go down.</p>
            <div className="mt-4 text-[9px] font-bold text-emerald-600 bg-emerald-500/10 p-2 flex flex-col gap-1">
              <span>+ DR Cash/Bank</span>
              <span>- CR Accounts Rec.</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. The Compliance Engine ── */}
      <div>
        <div className="mb-6">
          <h2 className="text-2xl font-black uppercase tracking-widest flex items-center gap-3">
            <BarChart3 className="h-6 w-6 text-orange-500" /> 2. The GST Engine
          </h2>
          <p className="text-muted-foreground mt-1">How sales and purchases automatically build your tax returns.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Sales Side */}
          <div className="border border-border bg-muted/10 p-6 flex flex-col h-full relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5">
              <ArrowRight className="h-32 w-32" />
            </div>
            <h3 className="text-xl font-black uppercase tracking-widest mb-6">Output Liability (Sales)</h3>
            
            <div className="space-y-4 flex-1">
              <div className="flex gap-4 items-start">
                <div className="h-8 w-8 rounded-none border border-border bg-background flex items-center justify-center shrink-0 font-bold">1</div>
                <div>
                  <h4 className="font-bold text-sm uppercase">You Post Invoices</h4>
                  <p className="text-xs text-muted-foreground mt-1">Every posted invoice records GST collected from customers.</p>
                </div>
              </div>
              <div className="flex gap-4 items-start">
                <div className="h-8 w-8 rounded-none border border-border bg-background flex items-center justify-center shrink-0 font-bold">2</div>
                <div>
                  <h4 className="font-bold text-sm uppercase">B2B vs B2C Auto-Sort</h4>
                  <p className="text-xs text-muted-foreground mt-1">Fynance checks if the Customer has a GSTIN. If yes, it goes to B2B. If no, it goes to B2C.</p>
                </div>
              </div>
              <div className="flex gap-4 items-start">
                <div className="h-8 w-8 rounded-none border-t-2 border-primary bg-primary/10 flex items-center justify-center shrink-0 font-bold text-primary">3</div>
                <div>
                  <h4 className="font-bold text-sm uppercase text-primary">GSTR-1 Generated</h4>
                  <p className="text-xs text-muted-foreground mt-1">Your monthly GSTR-1 is instantly ready to export as JSON and upload to the Govt portal.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Purchases Side */}
          <div className="border border-border bg-muted/10 p-6 flex flex-col h-full relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5">
              <ArrowDown className="h-32 w-32" />
            </div>
            <h3 className="text-xl font-black uppercase tracking-widest mb-6">Input Tax Credit (Purchases)</h3>
            
            <div className="space-y-4 flex-1">
              <div className="flex gap-4 items-start">
                <div className="h-8 w-8 rounded-none border border-border bg-background flex items-center justify-center shrink-0 font-bold">1</div>
                <div>
                  <h4 className="font-bold text-sm uppercase">You Post Bills</h4>
                  <p className="text-xs text-muted-foreground mt-1">When you buy stock or pay rent, you log a Bill. This GST is your Input Tax Credit (ITC).</p>
                </div>
              </div>
              <div className="flex gap-4 items-start">
                <div className="h-8 w-8 rounded-none border border-border bg-background flex items-center justify-center shrink-0 font-bold">2</div>
                <div>
                  <h4 className="font-bold text-sm uppercase">ITC Workbench</h4>
                  <p className="text-xs text-muted-foreground mt-1">You review bills in the ITC Workbench. Mark them ELIGIBLE, DEFERRED, or BLOCKED.</p>
                </div>
              </div>
              <div className="flex gap-4 items-start">
                <div className="h-8 w-8 rounded-none border-t-2 border-orange-500 bg-orange-500/10 flex items-center justify-center shrink-0 font-bold text-orange-600">3</div>
                <div>
                  <h4 className="font-bold text-sm uppercase text-orange-600">GSTR-2B Matching</h4>
                  <p className="text-xs text-muted-foreground mt-1">Upload govt 2B JSON. Fynance auto-matches your books against what vendors filed to find missing ITC.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="mt-4 border-2 border-primary bg-primary/5 p-6 text-center">
          <p className="font-black uppercase tracking-widest text-lg">Net Tax = Output (Sales) − Input (Purchases)</p>
          <p className="text-xs text-muted-foreground mt-2">This final amount goes into your GSTR-3B.</p>
        </div>
      </div>

      {/* ── 3. The Core Rules ── */}
      <div>
        <div className="mb-6">
          <h2 className="text-2xl font-black uppercase tracking-widest flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-red-500" /> 3. The Golden Rules
          </h2>
          <p className="text-muted-foreground mt-1">The unbreakable laws that keep your data safe and accurate.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <Card className="rounded-none border-l-4 border-l-red-500">
            <CardContent className="p-6">
              <RefreshCw className="h-8 w-8 text-red-500 mb-4" />
              <h3 className="font-black uppercase tracking-widest text-sm mb-2">Double-Entry Always</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Fynance is a true double-entry system. For every Debit there is a Credit. You cannot save an unbalanced journal entry. If you delete a posted invoice, Fynance automatically reverses the journal entry.
              </p>
            </CardContent>
          </Card>
          
          <Card className="rounded-none border-l-4 border-l-purple-500">
            <CardContent className="p-6">
              <ShieldCheck className="h-8 w-8 text-purple-500 mb-4" />
              <h3 className="font-black uppercase tracking-widest text-sm mb-2">Ironclad Isolation</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Your data is locked at the database level using Postgres Row Level Security (RLS). Even if the app breaks, it is mathematically impossible for someone else to query your organization's data.
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-none border-l-4 border-l-yellow-500">
            <CardContent className="p-6">
              <BookOpen className="h-8 w-8 text-yellow-500 mb-4" />
              <h3 className="font-black uppercase tracking-widest text-sm mb-2">GSTIN is King</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                The GSTIN field on Customers and Vendors dictates everything. A missing GSTIN means B2C instead of B2B. A wrong GSTIN means ITC won't match in GSTR-2B. Always fill it out!
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

    </div>
  )
}
