import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  IndianRupee,
  Plus,
  RefreshCw,
  Users
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { AdminShell } from '../features/admin/components/AdminShell';
import { BookingDetailModal } from '../features/admin/components/BookingDetailModal';
import { BookingStatusBadge } from '../features/admin/components/StatusBadge';
import { WalkInBookingModal } from '../features/admin/components/WalkInBookingModal';
import { useDashboardSummary } from '../features/admin/hooks/useAdminQueries';
import type { AdminBooking } from '../features/admin/types';
import { formatTime12h } from '../features/booking/utils/dateAndPrice';

export function AdminDashboardPage() {
  const summaryQuery = useDashboardSummary();
  const [selectedBooking, setSelectedBooking] = useState<AdminBooking | null>(
    null
  );
  const [showWalkIn, setShowWalkIn] = useState(false);

  const summary = summaryQuery.data;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Dashboard Overview
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400">
              {summary ? `Today (${summary.todayDate} · ${summary.timezone})` : 'Loading venue status...'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void summaryQuery.refetch()}
              disabled={summaryQuery.isFetching}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${summaryQuery.isFetching ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            {summary && (
              <Button size="sm" onClick={() => setShowWalkIn(true)}>
                <Plus className="h-4 w-4" />
                Walk-In
              </Button>
            )}
          </div>
        </div>

        {summaryQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/60"
              />
            ))}
          </div>
        ) : summaryQuery.isError || !summary ? (
          <Card className="p-6 text-center space-y-3">
            <p className="text-sm text-rose-300">
              Could not load dashboard metrics.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void summaryQuery.refetch()}
            >
              Retry
            </Button>
          </Card>
        ) : (
          <>
            {/* Top KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Today&apos;s Active Bookings</span>
                  <CalendarCheck className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="text-2xl font-bold text-white">
                  {summary.counts.totalActiveToday}
                </p>
                <p className="text-xs text-zinc-400">
                  {summary.counts.confirmedToday} confirmed ·{' '}
                  {summary.counts.completedToday} completed ·{' '}
                  {summary.counts.cancelledToday} cancelled
                </p>
              </Card>

              <Card className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Current Venue Occupancy</span>
                  <Users className="h-4 w-4 text-cyan-400" />
                </div>
                <p className="text-2xl font-bold text-white">
                  {summary.occupancy.currentPeople} /{' '}
                  {summary.occupancy.maxVenueCapacity}
                </p>
                <p className="text-xs text-zinc-400">
                  {summary.occupancy.occupiedSystems.length > 0
                    ? `Active: ${summary.occupancy.occupiedSystems.join(', ')}`
                    : 'No system currently occupied'}
                </p>
              </Card>

              <Card className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Today&apos;s Expected Collection</span>
                  <IndianRupee className="h-4 w-4 text-amber-400" />
                </div>
                <p className="text-2xl font-bold text-emerald-400">
                  ₹{summary.revenue.todayExpectedAmount}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {summary.revenue.label}
                </p>
              </Card>
            </div>

            {/* Today's Slot Breakdown per Resource */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {Object.entries(summary.slotsByResource).map(([code, stats]) => (
                <Card key={code} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-white">
                      {stats.name} ({code})
                    </h2>
                    <span className="text-xs text-zinc-400">
                      {stats.total} total slots today
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2">
                      <p className="text-base font-bold text-emerald-300">
                        {stats.available}
                      </p>
                      <p className="text-[11px] text-zinc-400">Available</p>
                    </div>
                    <div className="rounded-xl border border-zinc-700 bg-zinc-800/60 p-2">
                      <p className="text-base font-bold text-white">
                        {stats.booked}
                      </p>
                      <p className="text-[11px] text-zinc-400">Booked</p>
                    </div>
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2">
                      <p className="text-base font-bold text-amber-300">
                        {stats.blocked}
                      </p>
                      <p className="text-[11px] text-zinc-400">Blocked</p>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-2">
                      <p className="text-base font-bold text-zinc-400">
                        {stats.unavailable}
                      </p>
                      <p className="text-[11px] text-zinc-500">Closed</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Upcoming Confirmed Bookings */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">
                  Upcoming Confirmed Bookings
                </h2>
                <Link
                  to="/admin/bookings"
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  View all →
                </Link>
              </div>

              {summary.upcomingBookings.length === 0 ? (
                <p className="text-sm text-zinc-400 py-4 text-center">
                  No upcoming confirmed bookings.
                </p>
              ) : (
                <div className="divide-y divide-zinc-800/80">
                  {summary.upcomingBookings.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBooking(b)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 py-3 text-left hover:bg-zinc-900/50 rounded-lg px-2 transition-colors cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-emerald-400">
                            {b.bookingReference}
                          </span>
                          <span className="text-sm font-semibold text-white">
                            {b.customer.name}
                          </span>
                          <BookingStatusBadge status={b.status} />
                        </div>
                        <p className="text-xs text-zinc-400">
                          {b.resourceCode === 'GTA6' ? 'GTA 6' : 'Multi-Game PS'} ·{' '}
                          {b.date} · {formatTime12h(b.startTime)}–
                          {formatTime12h(b.endTime)} · {b.memberCount}{' '}
                          {b.memberCount === 1 ? 'person' : 'people'}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-white">
                        ₹{b.pricingSnapshot.totalAmount}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </Card>
          </>
        )}
      </div>

      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}

      {showWalkIn && summary && (
        <WalkInBookingModal
          defaultDate={summary.todayDate}
          onClose={() => setShowWalkIn(false)}
        />
      )}
    </AdminShell>
  );
}
