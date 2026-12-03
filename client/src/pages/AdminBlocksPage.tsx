import { useState } from 'react';
import { AlertCircle, Ban, Trash2 } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AdminShell } from '../features/admin/components/AdminShell';
import {
  useAdminBlocks,
  useCreateAdminBlock,
  useDeleteAdminBlock
} from '../features/admin/hooks/useAdminQueries';
import type { BlockScope } from '../features/admin/types';
import type { ResourceCode } from '../features/booking/types';
import {
  formatTime12h,
  getTodayInTimezone
} from '../features/booking/utils/dateAndPrice';

export function AdminBlocksPage() {
  const [activeOnly, setActiveOnly] = useState(true);
  const blocksQuery = useAdminBlocks(activeOnly);
  const createMutation = useCreateAdminBlock();
  const deleteMutation = useDeleteAdminBlock();

  const [scope, setScope] = useState<BlockScope>('RESOURCE');
  const [resourceCode, setResourceCode] = useState<ResourceCode>('GTA6');
  const [date, setDate] = useState(() => getTodayInTimezone('Asia/Kolkata'));
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('16:00');
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await createMutation.mutateAsync({
        scope,
        resourceCode: scope === 'RESOURCE' ? resourceCode : null,
        date,
        startTime,
        endTime,
        reason: reason.trim()
      });
      setReason('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to create block.'
      );
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Availability Blocks
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400">
            Temporarily block a specific console or the entire venue for maintenance or events.
          </p>
        </div>

        {/* Create Block Form */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Ban className="h-4 w-4 text-amber-400" />
            Block a Time Interval
          </h2>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form
            onSubmit={handleCreate}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div className="space-y-1">
              <label className="block text-xs text-zinc-300">Scope</label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as BlockScope)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              >
                <option value="RESOURCE">Single System</option>
                <option value="VENUE">Entire Venue</option>
              </select>
            </div>

            {scope === 'RESOURCE' && (
              <div className="space-y-1">
                <label className="block text-xs text-zinc-300">System</label>
                <select
                  value={resourceCode}
                  onChange={(e) =>
                    setResourceCode(e.target.value as ResourceCode)
                  }
                  className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                >
                  <option value="GTA6">GTA 6</option>
                  <option value="MULTI_GAME">Multi-Game PS</option>
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs text-zinc-300">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-zinc-300">Start</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-zinc-300">End</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              />
            </div>

            <div className="space-y-1 sm:col-span-2 lg:col-span-1">
              <label className="block text-xs text-zinc-300">Reason</label>
              <input
                type="text"
                placeholder="Maintenance..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-6 flex justify-end">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Blocking...' : 'Create Block'}
              </Button>
            </div>
          </form>
        </Card>

        {/* Existing Blocks */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">
              {activeOnly ? 'Active Blocks' : 'All Blocks'}
            </h2>
            <button
              type="button"
              onClick={() => setActiveOnly((v) => !v)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700 cursor-pointer"
            >
              {activeOnly ? 'Show Inactive Too' : 'Show Active Only'}
            </button>
          </div>

          {blocksQuery.isLoading ? (
            <p className="text-sm text-zinc-400">Loading blocks...</p>
          ) : !blocksQuery.data || blocksQuery.data.length === 0 ? (
            <p className="text-sm text-zinc-400 py-4 text-center">
              No blocks found.
            </p>
          ) : (
            <div className="space-y-2.5">
              {blocksQuery.data.map((blk) => (
                <div
                  key={blk.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge tone={blk.isActive ? 'warning' : 'neutral'}>
                        {blk.scope === 'VENUE'
                          ? 'Entire Venue'
                          : blk.resourceCode}
                      </Badge>
                      <span className="text-sm font-semibold text-white">
                        {blk.date} · {formatTime12h(blk.startTime)} –{' '}
                        {formatTime12h(blk.endTime)}
                      </span>
                      {!blk.isActive && (
                        <span className="text-xs text-zinc-500">(Removed)</span>
                      )}
                    </div>
                    {blk.reason && (
                      <p className="text-xs text-zinc-400">{blk.reason}</p>
                    )}
                  </div>

                  {blk.isActive && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => void deleteMutation.mutateAsync(blk.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Unblock
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
