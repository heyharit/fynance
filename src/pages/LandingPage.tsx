import { Link } from 'react-router-dom'
import { ArrowRight, Zap, Activity, Shield } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'
import { Logo } from '@/components/ui/Logo'

export function LandingPage() {
  const { theme, setTheme } = useTheme()

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 font-sans overflow-hidden">
      
      {/* ── Nav ── */}
      <nav className="fixed top-0 w-full z-50 bg-background/80 backdrop-blur-xl border-b-2 border-border px-4 md:px-8 py-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Logo className="h-8 w-8 text-foreground" />
          <div className="text-2xl font-black tracking-tighter uppercase">FYNANCE<span className="text-primary">.</span></div>
        </div>
        <div className="flex gap-4 md:gap-8 items-center shrink-0">
          <button 
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground hidden sm:block transition-colors"
          >
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <Link to="/login" className="text-sm font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors hidden xs:block">
            Login
          </Link>
          <Link to="/app" className="bg-primary text-primary-foreground px-6 py-3 font-black text-xs md:text-sm uppercase tracking-widest hover:bg-primary/90 transition-colors shadow-[4px_4px_0_0_#000] dark:shadow-[4px_4px_0_0_#fff] hover:translate-y-[2px] hover:translate-x-[2px] hover:shadow-[2px_2px_0_0_#000] dark:hover:shadow-[2px_2px_0_0_#fff]">
            Launch Engine
          </Link>
        </div>
      </nav>

      <main className="pt-32 pb-20">
        
        {/* ── Hero ── */}
        <section className="px-4 md:px-8 max-w-[1400px] mx-auto animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <div className="flex flex-col items-center text-center space-y-8 mt-12">
            <div className="inline-flex items-center gap-2 px-4 py-2 border-2 border-primary bg-primary/10 text-primary font-bold text-xs uppercase tracking-widest">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </span>
              Fynance 2.0 is Live
            </div>
            
            <h1 className="text-[14vw] md:text-[8vw] leading-[0.85] font-black tracking-tighter uppercase">
              Financial <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-500">
                Supremacy.
              </span>
            </h1>
            
            <p className="text-xl md:text-3xl font-medium text-muted-foreground max-w-3xl leading-snug">
              Stop fighting with legacy software. The ultimate cloud accounting and GST compliance engine built for modern Indian businesses.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-6 mt-8">
              <Link to="/app" className="flex items-center justify-center gap-3 bg-foreground text-background px-10 py-5 font-black text-lg uppercase tracking-widest hover:opacity-90 transition-all shadow-[6px_6px_0_0_var(--theme-primary)] hover:translate-y-[2px] hover:translate-x-[2px] hover:shadow-[4px_4px_0_0_var(--theme-primary)]">
                Enter Dashboard <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </section>

        {/* ── Ticker Tape ── */}
        <div className="w-full overflow-hidden border-y-4 border-border bg-muted mt-32 py-4 flex relative whitespace-nowrap">
          <div className="animate-[marquee_20s_linear_infinite] flex items-center gap-8 text-2xl font-black uppercase tracking-widest text-muted-foreground/50">
            <span>GST COMPLIANT</span> • <span>AUTOMATED E-INVOICING</span> • <span>WHATSAPP INTEGRATION</span> • <span>DOUBLE-ENTRY LEDGERS</span> • <span>ITC RECONCILIATION</span> • <span>CLOUD NATIVE</span> •
            <span>GST COMPLIANT</span> • <span>AUTOMATED E-INVOICING</span> • <span>WHATSAPP INTEGRATION</span> • <span>DOUBLE-ENTRY LEDGERS</span> • <span>ITC RECONCILIATION</span> • <span>CLOUD NATIVE</span> •
          </div>
        </div>

        {/* ── Abstract App Preview ── */}
        <section className="px-4 md:px-8 max-w-[1400px] mx-auto mt-32">
          <div className="relative w-full aspect-video border-4 border-border bg-background shadow-2xl p-4 md:p-8 flex flex-col gap-4 overflow-hidden group">
            {/* Fake Sidebar */}
            <div className="absolute top-0 left-0 bottom-0 w-16 md:w-48 border-r-4 border-border bg-muted/20 p-4 flex flex-col gap-4">
              <div className="h-8 w-8 bg-primary rounded-none mb-8" />
              <div className="h-4 w-full bg-border rounded-none" />
              <div className="h-4 w-3/4 bg-border rounded-none" />
              <div className="h-4 w-5/6 bg-border rounded-none" />
            </div>
            
            {/* Fake Content */}
            <div className="ml-20 md:ml-56 flex-1 flex flex-col gap-6 relative z-10">
              <div className="flex justify-between items-center">
                <div className="h-10 w-48 bg-border" />
                <div className="h-10 w-32 bg-primary animate-pulse" />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="h-24 md:h-32 border-4 border-border bg-background p-4 flex flex-col justify-end group-hover:-translate-y-2 transition-transform duration-500">
                  <div className="h-3 w-16 bg-muted-foreground mb-2" />
                  <div className="h-8 w-24 bg-foreground" />
                </div>
                <div className="h-24 md:h-32 border-4 border-border bg-background p-4 flex flex-col justify-end group-hover:-translate-y-4 transition-transform duration-500 delay-100">
                  <div className="h-3 w-16 bg-muted-foreground mb-2" />
                  <div className="h-8 w-24 bg-green-500" />
                </div>
                <div className="h-24 md:h-32 border-4 border-border bg-background p-4 flex flex-col justify-end group-hover:-translate-y-2 transition-transform duration-500 delay-200">
                  <div className="h-3 w-16 bg-muted-foreground mb-2" />
                  <div className="h-8 w-24 bg-red-500" />
                </div>
              </div>
              <div className="flex-1 border-4 border-border bg-muted/10 p-4 relative overflow-hidden">
                 <div className="absolute bottom-0 left-0 w-1/3 h-1/2 bg-blue-500/20 border-t-4 border-blue-500" />
                 <div className="absolute bottom-0 left-1/3 w-1/3 h-3/4 bg-blue-500/20 border-t-4 border-blue-500" />
                 <div className="absolute bottom-0 left-2/3 w-1/3 h-full bg-blue-500/20 border-t-4 border-blue-500" />
              </div>
            </div>
            
            {/* Floating Glass Element */}
            <div className="absolute -right-10 -bottom-10 h-64 w-64 bg-primary/20 blur-3xl rounded-full pointer-events-none group-hover:scale-150 transition-transform duration-1000" />
          </div>
        </section>

        {/* ── Feature Grid ── */}
        <section className="px-4 md:px-8 max-w-[1400px] mx-auto mt-40">
          <h2 className="text-5xl md:text-7xl font-black tracking-tighter uppercase mb-16">The Engine</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="border-4 border-border p-10 bg-background hover:-translate-y-2 hover:shadow-[8px_8px_0_0_var(--theme-primary)] transition-all">
              <Zap className="h-12 w-12 text-primary mb-8" />
              <h3 className="text-2xl font-black uppercase tracking-widest mb-4">Kinetic Velocity</h3>
              <p className="text-muted-foreground font-medium leading-relaxed">
                Mouseless command architecture. Input invoices at terminal velocity without touching your trackpad. Built for speed.
              </p>
            </div>
            <div className="border-4 border-border p-10 bg-background hover:-translate-y-2 hover:shadow-[8px_8px_0_0_#3b82f6] transition-all md:translate-y-8">
              <Activity className="h-12 w-12 text-blue-500 mb-8" />
              <h3 className="text-2xl font-black uppercase tracking-widest mb-4">Unbreakable Ledgers</h3>
              <p className="text-muted-foreground font-medium leading-relaxed">
                Strict double-entry constraints enforced at the database level. Unbalanced journals are categorically rejected.
              </p>
            </div>
            <div className="border-4 border-border p-10 bg-background hover:-translate-y-2 hover:shadow-[8px_8px_0_0_#10b981] transition-all md:translate-y-16">
              <Shield className="h-12 w-12 text-emerald-500 mb-8" />
              <h3 className="text-2xl font-black uppercase tracking-widest mb-4">Automated GST</h3>
              <p className="text-muted-foreground font-medium leading-relaxed">
                GSTR-1, GSTR-2B matching, and ITC Workbench built-in. Generate compliant JSON payloads directly from your books.
              </p>
            </div>
          </div>
        </section>

        {/* ── Giant CTA ── */}
        <section className="mt-48 bg-foreground text-background py-32 px-4 text-center border-y-8 border-primary">
          <h2 className="text-5xl md:text-8xl font-black tracking-tighter uppercase mb-8">
            Ready to upgrade?
          </h2>
          <p className="text-xl md:text-2xl font-medium text-muted-foreground max-w-2xl mx-auto mb-12">
            Join the new standard of financial software. Stop using tools built in the 1990s.
          </p>
          <Link to="/app" className="inline-flex items-center gap-4 bg-primary text-primary-foreground px-12 py-6 font-black text-2xl uppercase tracking-widest hover:scale-105 transition-transform">
            Start Free Trial <ArrowRight className="h-8 w-8" />
          </Link>
        </section>

      </main>
      
      {/* ── Footer ── */}
      <footer className="bg-background pt-20 pb-10 px-4 md:px-8 border-t border-border overflow-hidden">
        <div className="max-w-[1400px] mx-auto flex flex-col md:flex-row justify-between items-center gap-8 mb-20">
          <div className="flex items-center gap-3">
            <Logo className="h-8 w-8 text-foreground" />
            <div className="text-2xl font-black tracking-tighter uppercase">FYNANCE</div>
          </div>
          <div className="flex gap-8 text-sm font-bold uppercase tracking-widest text-muted-foreground">
            <Link to="/app" className="hover:text-foreground">App</Link>
            <a href="#" className="hover:text-foreground">Twitter</a>
            <a href="#" className="hover:text-foreground">GitHub</a>
          </div>
        </div>
        <div className="text-[20vw] font-black tracking-tighter leading-none text-center text-muted/30 select-none pointer-events-none">
          FYNANCE
        </div>
      </footer>

    </div>
  )
}
