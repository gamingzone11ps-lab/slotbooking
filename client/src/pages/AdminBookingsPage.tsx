import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { AdminShell } from '../features/admin/components/AdminShell';
import { BookingDetailModal } from '../features/admin/components/BookingDetailModal';
import { BookingStatusBadge } from '../features/admin/components/StatusBadge';
import { WalkInBookingModal } from '../features/admin/components/WalkInBookingModal';
import { useAdminBookings } from '../features/admin/hooks/useAdminQueries';
import type { AdminBooking, BookingStatus } from '../features/admin/types';
import type { ResourceCode } from '../features/booking/types';
import {
  formatTime12h,
  getTodayInTimezone
} from '../features/booking/utils/dateAndPrice';

export function AdminBookingsPage() {
  const todayIST = getTodayInTimezone('Asia/Kolkata');

  const [dateFilter, setDateFilter] = useState(todayIST);
  const [resourceCode, setResourceCode] = useState<ResourceCode | ''>('');
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [selectedBooking, setSelectedBooking] = useState<AdminBooking | null>(
    null
  );
  const [showWalkIn, setShowWalkIn] = useState(false);

  const bookingsQuery = useAdminBookings({
    date: dateFilter || undefined,
    resourceCode,
    status,
    search: search.trim() || undefined,
    page,
    limit: 25
  });

  const data = bookingsQuery.data;

  return (
    <AdminShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Bookings
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400">
              Search, create walk-ins, edit slots, or cancel reservations.
            </p>
          </div>
          <Button size="sm" onClick={() => setShowWalkIn(true)}>
            <Plus className="h-4 w-4" />
            New Walk-In Booking
          </Button>
        </div>

        {/* Filters */}
        <Card className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-500" />
            <input
              type="search"
              placeholder="Search reference, name, or phone..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setPage(1);
                }}
                className="h-10 rounded-xl border border-zinc-700 bg-zinc-800 px-2.5 text-xs text-zinc-300 hover:bg-zinc-700 cursor-pointer"
              >
                All
              </button>
            )}
          </div>

          <select
            aria-label="Filter by gaming system"
            value={resourceCode}
            onChange={(e) => {
              setResourceCode(e.target.value as ResourceCode | '');
              setPage(1);
            }}
            className="h-10 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
          >
            <option value="">All Systems</option>
            <option value="GTA6">GTA 6</option>
            <option value="MULTI_GAME">Multi-Game PS</option>
          </select>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as BookingStatus | '');
              setPage(1);
            }}
            className="h-10 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="NO_SHOW">No Show</option>
          </select>
        </Card>

        {bookingsQuery.isLoading ? (
          <Card className="p-6 text-center text-sm text-zinc-400">
            Loading bookings...
          </Card>
        ) : bookingsQuery.isError || !data ? (
          <Card className="p-6 text-center space-y-3">
            <p className="text-sm text-rose-300">Failed to load bookings.</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void bookingsQuery.refetch()}
            >
              Retry
            </Button>
          </Card>
        ) : data.bookings.length === 0 ? (
          <Card className="p-8 text-center text-sm text-zinc-400">
            No bookings matched your filters.
          </Card>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-zinc-800 bg-[#12161f]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Ref</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">System</th>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Players</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {data.bookings.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => setSelectedBooking(b)}
                      className="hover:bg-zinc-900/60 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-bold text-emerald-400">
                        {b.bookingReference}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-white">
                          {b.customer.name}
                        </div>
                        <div className="text-xs text-zinc-400">
                          {b.customer.phone}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-zinc-200">
                        {b.resourceCode === 'GTA6' ? 'GTA 6' : 'Multi-Game PS'}
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-300">
                        <div>{b.date}</div>
                        <div>
                          {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-zinc-200">
                        {b.memberCount}
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">
                        ₹{b.pricingSnapshot.totalAmount}
                      </td>
                      <td className="px-4 py-3">
                        <BookingStatusBadge status={b.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="space-y-3 md:hidden">
              {data.bookings.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBooking(b)}
                  className="w-full rounded-2xl border border-zinc-800 bg-[#12161f] p-4 text-left space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-emerald-400">
                      {b.bookingReference}
                    </span>
                    <BookingStatusBadge status={b.status} />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-white">
                      {b.customer.name}
                    </span>
                    <span className="text-sm font-bold text-emerald-400">
                      ₹{b.pricingSnapshot.totalAmount}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    {b.resourceCode === 'GTA6' ? 'GTA 6' : 'Multi-Game PS'} ·{' '}
                    {b.date} · {formatTime12h(b.startTime)}–
                    {formatTime12h(b.endTime)} · {b.memberCount}p
                  </p>
                </button>
              ))}
            </div>

            {/* Pagination */}
            {data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>
                  Page {data.pagination.page} of {data.pagination.totalPages} (
                  {data.pagination.total} total)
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
          </>
        )}
      </div>

      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}

      {showWalkIn && (
        <WalkInBookingModal
          defaultDate={dateFilter || todayIST}
          onClose={() => setShowWalkIn(false)}
        />
      )}
    </AdminShell>
  );
}
