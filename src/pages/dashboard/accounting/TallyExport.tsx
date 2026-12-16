import { useState } from 'react'
import { toast } from '@/components/ui/Toast'
import { Card, CardContent } from '@/components/ui/LabelCard'
import { DownloadCloud } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useOrganization } from '@/hooks/useOrganization'
import { supabase } from '@/lib/supabase'

export function TallyExport() {
  const { currentOrg } = useOrganization()
  const [loading, setLoading] = useState(false)

  const generateTallyXML = async () => {
    setLoading(true)
    
    const { data: entries } = await supabase
      .from('journal_entries')
      .select('entry_number, entry_date, description, journal_entry_lines(account_id, debit, credit, accounts(name))')
      .eq('organization_id', currentOrg!.id)
      .eq('status', 'POSTED')

    if (!entries || entries.length === 0) {
      toast('No posted journal entries found to export.', 'warning')
      setLoading(false)
      return
    }

    let xml = `<?xml version="1.0"?>\n<ENVELOPE>\n  <HEADER>\n    <TALLYREQUEST>Import Data</TALLYREQUEST>\n  </HEADER>\n  <BODY>\n    <IMPORTDATA>\n      <REQUESTDESC>\n        <REPORTNAME>Vouchers</REPORTNAME>\n        <STATICVARIABLES>\n          <SVCURRENTCOMPANY>${currentOrg?.name}</SVCURRENTCOMPANY>\n        </STATICVARIABLES>\n      </REQUESTDESC>\n      <REQUESTDATA>\n`;

    entries.forEach(entry => {
      const dateStr = entry.entry_date.replace(/-/g, '')
      
      xml += `        <TALLYMESSAGE xmlns:UDF="TallyUDF">\n          <VOUCHER VCHTYPE="Journal" ACTION="Create">\n            <DATE>${dateStr}</DATE>\n            <VOUCHERNUMBER>${entry.entry_number}</VOUCHERNUMBER>\n            <NARRATION>${entry.description || ''}</NARRATION>\n`;

      entry.journal_entry_lines.forEach((line: any) => {
        const isDebit = line.debit > 0
        const amount = isDebit ? `-${line.debit}` : `${line.credit}`
        
        xml += `            <ALLLEDGERENTRIES.LIST>\n              <LEDGERNAME>${line.accounts.name}</LEDGERNAME>\n              <ISDEEMEDPOSITIVE>${isDebit ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>\n              <AMOUNT>${amount}</AMOUNT>\n            </ALLLEDGERENTRIES.LIST>\n`;
      })

      xml += `          </VOUCHER>\n        </TALLYMESSAGE>\n`;
    })

    xml += `      </REQUESTDATA>\n    </IMPORTDATA>\n  </BODY>\n</ENVELOPE>`;

    const blob = new Blob([xml], { type: 'text/xml' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tally_export_${currentOrg?.name.replace(/\s+/g, '_')}.xml`
    a.click()
    window.URL.revokeObjectURL(url)

    setLoading(false)
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">The Tally Bridge</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">Export Books to Tally ERP 9 / Tally Prime</p>
        </div>
      </div>

      <Card className="glass-card border-white/10 shadow-2xl">
        <CardContent className="p-12 flex flex-col items-center justify-center text-center space-y-6">
          <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
            <DownloadCloud className="h-10 w-10 text-primary" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-bold">Generate Tally XML</h3>
            <p className="text-muted-foreground text-sm max-w-md">
              Extract all your posted journal entries from Fynance and download them in a Tally-compliant XML schema. Your traditional accountant can directly ingest this into their legacy system with one click.
            </p>
          </div>
          <Button 
            onClick={generateTallyXML}
            disabled={loading}
            className="h-12 px-8 uppercase font-bold tracking-widest bg-primary text-white hover:shadow-[0_0_20px_rgba(139,92,246,0.5)] transition-all">
            {loading ? 'Compiling XML...' : 'Download Tally Export'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}


