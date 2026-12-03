import { useState } from 'react';
import { Ban, Plus } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AdminShell } from '../features/admin/components/AdminShell';
import { BookingDetailModal } from '../features/admin/components/BookingDetailModal';
import { WalkInBookingModal } from '../features/admin/components/WalkInBookingModal';
import {
  useAdminCalendar,
  useCreateAdminBlock,
  useDeleteAdminBlock
} from '../features/admin/hooks/useAdminQueries';
import type { AdminBooking } from '../features/admin/types';
import type { ResourceCode } from '../features/booking/types';
import {
  formatTime12h,
  getTodayInTimezone
} from '../features/booking/utils/dateAndPrice';

export function AdminCalendarPage() {
  const [date, setDate] = useState(() => getTodayInTimezone('Asia/Kolkata'));
  const calendarQuery = useAdminCalendar(date);
  const createBlockMutation = useCreateAdminBlock();
  const deleteBlockMutation = useDeleteAdminBlock();

  const [selectedBooking, setSelectedBooking] = useState<AdminBooking | null>(
    null
  );
  const [walkInPreset, setWalkInPreset] = useState<{
    resourceCode: ResourceCode;
    startTime: string;
  } | null>(null);
  const [blockError, setBlockError] = useState<string | null>(null);

  const calendar = calendarQuery.data;

  const handleQuickBlock = async (
    resourceCode: ResourceCode,
    startTime: string,
    endTime: string
  ) => {
    setBlockError(null);
    try {
      await createBlockMutation.mutateAsync({
        scope: 'RESOURCE',
        resourceCode,
        date,
        startTime,
        endTime,
        reason: 'Blocked from calendar'
      });
    } catch (err) {
      setBlockError(
        err instanceof Error ? err.message : 'Failed to block slot.'
      );
    }
  };

  return (
    <AdminShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Calendar &amp; Slot Lanes
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400">
              Two-system timeline with live venue occupancy and quick slot controls.
            </p>
          </div>
          <input
            type="date"
            aria-label="Select calendar date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
          />
        </div>

        {blockError && (
          <Card className="border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {blockError}
          </Card>
        )}

        {calendarQuery.isLoading ? (
          <Card className="p-6 text-center text-sm text-zinc-400">
            Loading calendar...
          </Card>
        ) : calendarQuery.isError || !calendar ? (
          <Card className="p-6 text-center space-y-3">
            <p className="text-sm text-rose-300">Failed to load calendar.</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void calendarQuery.refetch()}
            >
              Retry
            </Button>
          </Card>
        ) : calendar.isClosed ? (
          <Card className="p-8 text-center text-sm text-zinc-400">
            Venue is marked closed on {calendar.date}.
          </Card>
        ) : (
          <>
            {/* Desktop Two-Lane Timeline */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-zinc-800 bg-[#12161f]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3 w-40">Time</th>
                    <th className="px-4 py-3 w-36">Venue Cap</th>
                    {calendar.resources.map((r) => (
                      <th key={r.code} className="px-4 py-3">
                        {r.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {calendar.timeline.map((row) => (
                    <tr key={row.startTime} className="align-top">
                      <td className="px-4 py-3 text-xs font-semibold text-white whitespace-nowrap">
                        {formatTime12h(row.startTime)} –{' '}
                        {formatTime12h(row.endTime)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            row.venueOccupancy >= row.maxVenueCapacity
                              ? 'danger'
                              : row.venueOccupancy > 0
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {row.venueOccupancy} / {row.maxVenueCapacity} ppl
                        </Badge>
                      </td>
                      {calendar.resources.map((r) => {
                        const lane = row.lanes[r.code];
                        if (!lane) return <td key={r.code} className="px-4 py-3" />;

                        if (lane.status === 'BOOKED' && lane.booking) {
                          const b = lane.booking;
                          return (
                            <td key={r.code} className="px-4 py-2.5">
                              <button
                                type="button"
                                onClick={() => setSelectedBooking(b)}
                                className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-left hover:bg-emerald-500/20 cursor-pointer"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-xs font-bold text-emerald-300">
                                    {b.bookingReference}
                                  </span>
                                  <span className="text-xs font-semibold text-white">
                                    {b.memberCount}p · ₹
                                    {b.pricingSnapshot.totalAmount}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs text-zinc-200">
                                  {b.customer.name}
                                </p>
                              </button>
                            </td>
                          );
                        }

                        if (lane.status === 'BLOCKED' && lane.block) {
                          const blk = lane.block;
                          return (
                            <td key={r.code} className="px-4 py-2.5">
                              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs">
                                <div>
                                  <p className="font-semibold text-amber-200">
                                    Blocked ({blk.scope})
                                  </p>
                                  <p className="text-zinc-300">
                                    {blk.reason || 'Unavailable'}
                                  </p>
                                </div>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={deleteBlockMutation.isPending}
                                  onClick={() =>
                                    void deleteBlockMutation.mutateAsync(blk.id)
                                  }
                                >
                                  Unblock
                                </Button>
                              </div>
                            </td>
                          );
                        }

                        return (
                          <td key={r.code} className="px-4 py-2.5">
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-zinc-800 px-3 py-2 text-xs text-zinc-400">
                              <span>Available</span>
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setWalkInPreset({
                                      resourceCode: r.code,
                                      startTime: row.startTime
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" />
                                  Book
                                </button>
                                <button
                                  type="button"
                                  disabled={createBlockMutation.isPending}
                                  onClick={() =>
                                    void handleQuickBlock(
                                      r.code,
                                      row.startTime,
                                      row.endTime
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                                >
                                  <Ban className="h-3 w-3" />
                                  Block
                                </button>
                              </div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Slot List */}
            <div className="space-y-3 md:hidden">
              {calendar.timeline.map((row) => (
                <Card key={row.startTime} className="space-y-3 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">
                      {formatTime12h(row.startTime)} –{' '}
                      {formatTime12h(row.endTime)}
                    </span>
                    <Badge
                      tone={
                        row.venueOccupancy >= row.maxVenueCapacity
                          ? 'danger'
                          : row.venueOccupancy > 0
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {row.venueOccupancy}/{row.maxVenueCapacity} ppl
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    {calendar.resources.map((r) => {
                      const lane = row.lanes[r.code];
                      if (!lane) return null;

                      if (lane.status === 'BOOKED' && lane.booking) {
                        const b = lane.booking;
                        return (
                          <button
                            key={r.code}
                            type="button"
                            onClick={() => setSelectedBooking(b)}
                            className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-left text-xs cursor-pointer"
                          >
                            <div className="flex justify-between font-semibold text-white">
                              <span>
                                {r.name} · {b.customer.name}
                              </span>
                              <span className="text-emerald-300">
                                {b.memberCount}p · ₹
                                {b.pricingSnapshot.totalAmount}
                              </span>
                            </div>
                          </button>
                        );
                      }

                      if (lane.status === 'BLOCKED' && lane.block) {
                        const blk = lane.block;
                        return (
                          <div
                            key={r.code}
                            className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs"
                          >
                            <span className="text-amber-200">
                              {r.name}: Blocked ({blk.reason || 'Unavailable'})
                            </span>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                void deleteBlockMutation.mutateAsync(blk.id)
                              }
                            >
                              Unblock
                            </Button>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={r.code}
                          className="flex items-center justify-between rounded-xl border border-zinc-800 px-3 py-2 text-xs text-zinc-400"
                        >
                          <span>{r.name}: Open</span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setWalkInPreset({
                                  resourceCode: r.code,
                                  startTime: row.startTime
                                })
                              }
                              className="rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-zinc-200"
                            >
                              Book
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuickBlock(
                                  r.code,
                                  row.startTime,
                                  row.endTime
                                )
                              }
                              className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300"
                            >
                              Block
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>

      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}

      {walkInPreset && (
        <WalkInBookingModal
          defaultDate={date}
          defaultResourceCode={walkInPreset.resourceCode}
          defaultStartTime={walkInPreset.startTime}
          onClose={() => setWalkInPreset(null)}
        />
      )}
    </AdminShell>
  );
}
