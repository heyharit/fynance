import { Card, CardContent } from '@/components/ui/LabelCard'
import { FileJson } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function GSTR1() {
  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">GSTR-1 Outward</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">Automated Sales Return Generation</p>
        </div>
        <Button className="h-12 px-6 rounded-none uppercase font-bold tracking-widest bg-primary text-white hover:shadow-[0_0_20px_rgba(139,92,246,0.5)] transition-all">
          Generate JSON
        </Button>
      </div>

      <Card className="border border-border rounded-none">
        <CardContent className="p-12 text-center text-muted-foreground">
          <FileJson className="h-16 w-16 mx-auto mb-4 opacity-20" />
          <h3 className="text-xl font-bold mb-2">No Data for Selected Period</h3>
          <p>Create some sales invoices to generate your GSTR-1 payload.</p>
        </CardContent>
      </Card>
    </div>
  )
}
