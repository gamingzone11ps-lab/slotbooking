import { useState } from 'react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AdminShell } from '../features/admin/components/AdminShell';
import { useAuditLogs } from '../features/admin/hooks/useAdminQueries';

export function AdminAuditLogsPage() {
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');

  const logsQuery = useAuditLogs({
    page,
    limit: 25,
    action: actionFilter || undefined
  });

  const data = logsQuery.data;

  return (
    <AdminShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Admin Audit Logs
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400">
              History of admin logins, booking changes, blocks, and setting updates.
            </p>
          </div>

          <select
            aria-label="Filter by audit action"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
          >
            <option value="">All Actions</option>
            <option value="ADMIN_LOGIN">Admin Login</option>
            <option value="ADMIN_PASSWORD_CHANGED">Password Changed</option>
            <option value="BOOKING_CREATED">Booking Created</option>
            <option value="BOOKING_UPDATED">Booking Updated</option>
            <option value="BOOKING_CANCELLED">Booking Cancelled</option>
            <option value="BOOKING_COMPLETED">Booking Completed</option>
            <option value="BOOKING_NO_SHOW">Booking No Show</option>
          </select>
        </div>

        {logsQuery.isLoading ? (
          <Card className="p-6 text-center text-sm text-zinc-400">
            Loading audit logs...
          </Card>
        ) : logsQuery.isError || !data ? (
          <Card className="p-6 text-center space-y-3">
            <p className="text-sm text-rose-300">Failed to load audit logs.</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void logsQuery.refetch()}
            >
              Retry
            </Button>
          </Card>
        ) : data.logs.length === 0 ? (
          <Card className="p-8 text-center text-sm text-zinc-400">
            No audit events recorded yet.
          </Card>
        ) : (
          <div className="space-y-3">
            {data.logs.map((log) => (
              <Card key={log.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="info">{log.action}</Badge>
                    <span className="text-xs font-medium text-zinc-300">
                      by {log.adminUsername}
                    </span>
                  </div>
                  <span className="text-xs text-zinc-400">
                    {new Date(log.createdAt).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata'
                    })}
                  </span>
                </div>

                {log.reason && (
                  <p className="text-xs text-zinc-300">
                    <span className="text-zinc-500">Reason:</span> {log.reason}
                  </p>
                )}

                {(log.before || log.after) && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px] font-mono">
                    {log.before && (
                      <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-900/80 p-2 text-zinc-400">
                        Before: {JSON.stringify(log.before, null, 2)}
                      </pre>
                    )}
                    {log.after && (
                      <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-900/80 p-2 text-emerald-300/90">
                        After: {JSON.stringify(log.after, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </Card>
            ))}

            {data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-zinc-400 pt-2">
                <span>
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= data.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
