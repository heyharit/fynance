import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useOrganization } from '@/hooks/useOrganization';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/LabelCard';

type ITCStatus = 'PENDING' | 'ELIGIBLE' | 'DEFERRED' | 'BLOCKED' | 'INELIGIBLE';

interface Vendor {
  display_name: string;
  tax_number: string | null;
}

interface Bill {
  id: string;
  bill_number: string;
  bill_date: string;
  taxable_amount: number;
  tax_total: number;
  itc_status: ITCStatus;
  vendors: Vendor | null;
}

const ITC_STATUS_OPTIONS: ITCStatus[] = ['PENDING', 'ELIGIBLE', 'DEFERRED', 'BLOCKED', 'INELIGIBLE'];

const statusBadge = (status: ITCStatus) => {
  const map: Record<ITCStatus, string> = {
    PENDING: 'bg-gray-100 text-gray-700 border border-gray-300',
    ELIGIBLE: 'bg-green-100 text-green-700 border border-green-300',
    DEFERRED: 'bg-yellow-100 text-yellow-700 border border-yellow-300',
    BLOCKED: 'bg-red-100 text-red-700 border border-red-300',
    INELIGIBLE: 'bg-red-100 text-red-700 border border-red-300',
  };
  return (
    <span className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-widest rounded-none ${map[status]}`}>
      {status}
    </span>
  );
};

const fmt = (amount: number, currency: string) =>
  `${currency || '₹'} ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function ITCWorkbench() {
  const { currentOrg } = useOrganization();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentOrg?.id) return;
    fetchBills();
  }, [currentOrg?.id]);

  const fetchBills = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('bills')
      .select('*, vendors(display_name, tax_number)')
      .eq('organization_id', currentOrg!.id)
      .eq('status', 'POSTED')
      .order('bill_date', { ascending: false });
    setBills((data as Bill[]) || []);
    setLoading(false);
  };

  const updateITCStatus = async (billId: string, newStatus: ITCStatus) => {
    await supabase.from('bills').update({ itc_status: newStatus }).eq('id', billId);
    setBills(prev => prev.map(b => b.id === billId ? { ...b, itc_status: newStatus } : b));
  };

  const currency = currentOrg?.currency || 'INR';

  const totalITC = bills.reduce((s, b) => s + (b.tax_total || 0), 0);
  const eligible = bills.filter(b => b.itc_status === 'ELIGIBLE').reduce((s, b) => s + (b.tax_total || 0), 0);
  const deferred = bills.filter(b => b.itc_status === 'DEFERRED').reduce((s, b) => s + (b.tax_total || 0), 0);
  const blocked = bills.filter(b => b.itc_status === 'BLOCKED').reduce((s, b) => s + (b.tax_total || 0), 0);

  const stats = [
    { label: 'Total ITC Available', value: fmt(totalITC, currency), color: 'border-t-green-500' },
    { label: 'Eligible', value: fmt(eligible, currency), color: 'border-t-blue-500' },
    { label: 'Deferred', value: fmt(deferred, currency), color: 'border-t-yellow-500' },
    { label: 'Blocked', value: fmt(blocked, currency), color: 'border-t-red-500' },
  ];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-4xl font-black uppercase tracking-tighter">ITC Workbench</h1>
        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1">
          Input Tax Credit Management Engine
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(stat => (
          <Card key={stat.label} className={`rounded-none border-t-4 ${stat.color}`}>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                {stat.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <p className="text-xl font-black">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="border border-border rounded-none overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted">
            <tr>
              {['Vendor', 'GSTIN', 'Bill #', 'Date', 'Taxable Amt', 'Tax Amt', 'ITC Status', 'Action'].map(h => (
                <th key={h} className="px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest border-b border-border">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground text-[10px] font-black uppercase tracking-widest">
                  Loading...
                </td>
              </tr>
            ) : bills.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground text-[10px] font-black uppercase tracking-widest">
                  No posted bills found
                </td>
              </tr>
            ) : bills.map(bill => (
              <tr key={bill.id} className="border-b border-border hover:bg-muted/50 transition-colors">
                <td className="px-4 py-2 font-medium">{bill.vendors?.display_name || '—'}</td>
                <td className="px-4 py-2 font-mono text-xs">{bill.vendors?.tax_number || '—'}</td>
                <td className="px-4 py-2 font-mono text-xs">{bill.bill_number}</td>
                <td className="px-4 py-2 text-xs">{new Date(bill.bill_date).toLocaleDateString('en-IN')}</td>
                <td className="px-4 py-2 text-right font-mono">{fmt(bill.taxable_amount || 0, currency)}</td>
                <td className="px-4 py-2 text-right font-mono">{fmt(bill.tax_total || 0, currency)}</td>
                <td className="px-4 py-2">{statusBadge(bill.itc_status || 'PENDING')}</td>
                <td className="px-4 py-2">
                  <select
                    value={bill.itc_status || 'PENDING'}
                    onChange={e => updateITCStatus(bill.id, e.target.value as ITCStatus)}
                    className="text-[10px] font-black uppercase tracking-widest border border-border rounded-none bg-background px-2 py-1 focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {ITC_STATUS_OPTIONS.map(opt => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
