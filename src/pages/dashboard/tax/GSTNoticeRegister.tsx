import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useOrganization } from '@/hooks/useOrganization';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/LabelCard';
import { Button } from '@/components/ui/Button';

type NoticeType = 'SCN' | 'ORDER' | 'AUDIT' | 'ASSESSMENT' | 'OTHER';
type NoticeStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

interface GSTNotice {
  id: string;
  notice_number: string;
  notice_type: NoticeType;
  notice_date: string;
  due_date: string;
  status: NoticeStatus;
  amount_in_dispute: number | null;
  description: string | null;
  organization_id: string;
}

interface FormState {
  notice_number: string;
  notice_type: NoticeType;
  notice_date: string;
  due_date: string;
  status: NoticeStatus;
  amount_in_dispute: string;
  description: string;
}

const NOTICE_TYPES: NoticeType[] = ['SCN', 'ORDER', 'AUDIT', 'ASSESSMENT', 'OTHER'];

const defaultForm: FormState = {
  notice_number: '',
  notice_type: 'SCN',
  notice_date: '',
  due_date: '',
  status: 'OPEN',
  amount_in_dispute: '',
  description: '',
};

const statusBadgeClass: Record<NoticeStatus, string> = {
  OPEN: 'border-t-4 border-t-red-500 bg-red-50 text-red-700',
  IN_PROGRESS: 'border-t-4 border-t-yellow-500 bg-yellow-50 text-yellow-700',
  RESOLVED: 'border-t-4 border-t-green-500 bg-green-50 text-green-700',
};

const StatusBadge = ({ status }: { status: NoticeStatus }) => (
  <span className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border ${statusBadgeClass[status]}`}>
    {status.replace('_', ' ')}
  </span>
);

export function GSTNoticeRegister() {
  const { currentOrg } = useOrganization();
  const [notices, setNotices] = useState<GSTNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!currentOrg?.id) return;
    fetchNotices();
  }, [currentOrg?.id]);

  const fetchNotices = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('gst_notices')
      .select('*')
      .eq('organization_id', currentOrg!.id)
      .order('due_date', { ascending: true });
    setNotices((data as GSTNotice[]) || []);
    setLoading(false);
  };

  const handleSave = async () => {
    if (!form.notice_number || !form.notice_date || !form.due_date) return;
    setSaving(true);
    const payload = {
      notice_number: form.notice_number,
      notice_type: form.notice_type,
      notice_date: form.notice_date,
      due_date: form.due_date,
      status: form.status,
      amount_in_dispute: form.amount_in_dispute ? parseFloat(form.amount_in_dispute) : null,
      description: form.description || null,
      organization_id: currentOrg!.id,
    };
    const { data } = await supabase.from('gst_notices').insert([payload]).select();
    if (data?.[0]) setNotices(prev => [...prev, data[0] as GSTNotice].sort(
      (a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
    ));
    setForm(defaultForm);
    setShowForm(false);
    setSaving(false);
  };

  const isOverdue = (notice: GSTNotice) =>
    notice.status === 'OPEN' && new Date(notice.due_date) < new Date();

  const inputClass = 'w-full border border-border rounded-none bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring';
  const labelClass = 'text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block';

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">Notice Register</h1>
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1">
            GST Compliance Notice Tracker
          </p>
        </div>
        <Button
          onClick={() => setShowForm(true)}
          className="rounded-none font-black uppercase tracking-widest text-xs"
        >
          + Add Notice
        </Button>
      </div>

      {showForm && (
        <Card className="rounded-none border-2 border-border">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              New GST Notice
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Notice Number *</label>
                <input
                  className={inputClass}
                  value={form.notice_number}
                  onChange={e => setForm(f => ({ ...f, notice_number: e.target.value }))}
                  placeholder="e.g. GST/SCN/2024/001"
                />
              </div>
              <div>
                <label className={labelClass}>Notice Type</label>
                <select
                  className={inputClass}
                  value={form.notice_type}
                  onChange={e => setForm(f => ({ ...f, notice_type: e.target.value as NoticeType }))}
                >
                  {NOTICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass}>Status</label>
                <select
                  className={inputClass}
                  value={form.status}
                  onChange={e => setForm(f => ({ ...f, status: e.target.value as NoticeStatus }))}
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Notice Date *</label>
                <input
                  type="date"
                  className={inputClass}
                  value={form.notice_date}
                  onChange={e => setForm(f => ({ ...f, notice_date: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelClass}>Due Date *</label>
                <input
                  type="date"
                  className={inputClass}
                  value={form.due_date}
                  onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelClass}>Amount in Dispute</label>
                <input
                  type="number"
                  className={inputClass}
                  value={form.amount_in_dispute}
                  onChange={e => setForm(f => ({ ...f, amount_in_dispute: e.target.value }))}
                  placeholder="0.00"
                />
              </div>
              <div className="col-span-2 md:col-span-3">
                <label className={labelClass}>Description / Notes</label>
                <textarea
                  className={inputClass + ' resize-none'}
                  rows={2}
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Brief description of the notice..."
                />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button
                onClick={handleSave}
                disabled={saving}
                className="rounded-none font-black uppercase tracking-widest text-xs"
              >
                {saving ? 'Saving...' : 'Save Notice'}
              </Button>
              <Button
                variant="outline"
                onClick={() => { setShowForm(false); setForm(defaultForm); }}
                className="rounded-none font-black uppercase tracking-widest text-xs"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="border border-border rounded-none overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted">
            <tr>
              {['Notice #', 'Type', 'Notice Date', 'Due Date', 'Amount in Dispute', 'Status', 'Notes'].map(h => (
                <th key={h} className="px-4 py-2 text-left text-[10px] font-black uppercase tracking-widest border-b border-border">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground text-[10px] font-black uppercase tracking-widest">
                  Loading...
                </td>
              </tr>
            ) : notices.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground text-[10px] font-black uppercase tracking-widest">
                  No notices recorded
                </td>
              </tr>
            ) : notices.map(notice => (
              <tr key={notice.id} className="border-b border-border hover:bg-muted/50 transition-colors">
                <td className="px-4 py-2 font-mono text-xs font-bold">{notice.notice_number}</td>
                <td className="px-4 py-2">
                  <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border border-border bg-muted">
                    {notice.notice_type}
                  </span>
                </td>
                <td className="px-4 py-2 text-xs">{new Date(notice.notice_date).toLocaleDateString('en-IN')}</td>
                <td className={`px-4 py-2 text-xs font-bold ${isOverdue(notice) ? 'text-red-600' : ''}`}>
                  {new Date(notice.due_date).toLocaleDateString('en-IN')}
                  {isOverdue(notice) && <span className="ml-1 text-[9px] font-black uppercase">Overdue</span>}
                </td>
                <td className="px-4 py-2 font-mono text-right">
                  {notice.amount_in_dispute != null
                    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: currentOrg?.currency || 'INR' }).format(notice.amount_in_dispute)
                    : '—'}
                </td>
                <td className="px-4 py-2"><StatusBadge status={notice.status} /></td>
                <td className="px-4 py-2 text-xs text-muted-foreground max-w-[200px] truncate">{notice.description || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
