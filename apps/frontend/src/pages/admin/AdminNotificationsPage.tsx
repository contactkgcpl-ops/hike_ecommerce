import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { ApiResponse, NotificationLogDTO } from '@hike/shared-types';
import { formatDateTime } from '@/lib/utils';
import { Badge, Card, Spinner } from '@/components/ui/primitives';

export function AdminNotificationsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: async () => (await api.get<ApiResponse<NotificationLogDTO[]>>('/admin/notifications?limit=50')).data.data,
  });

  const logs = data || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900">Notification Logs</h1>
        <p className="text-sm text-slate-500">Audit trail of WhatsApp Click-to-Chat links and SMTP Email dispatches.</p>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-12"><Spinner /></div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">No notification events recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-brand-700">{l.order?.orderNumber || '—'}</td>
                    <td className="px-4 py-3"><Badge variant="secondary">{l.channel}</Badge></td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{l.recipient}</td>
                    <td className="px-4 py-3 text-slate-700 text-xs">
                      {l.subject || '—'}
                      {l.errorMessage && <span className="block text-rose-600">{l.errorMessage}</span>}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        variant={
                          l.status === 'SENT'
                            ? 'success'
                            : l.status === 'FAILED'
                              ? 'destructive'
                              : l.status === 'READY'
                                ? 'secondary'
                                : 'warning'
                        }
                      >
                        {l.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
