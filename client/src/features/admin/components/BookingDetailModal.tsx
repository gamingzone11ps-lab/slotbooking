import { useState } from 'react';
import { AlertCircle, CheckCircle2, Trash2, UserX, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { useResources } from '../../booking/hooks/useBookingQueries';
import type { ResourceCode } from '../../booking/types';
import { formatTime12h } from '../../booking/utils/dateAndPrice';
import {
  useCancelAdminBooking,
  useCompleteAdminBooking,
  useNoShowAdminBooking,
  useUpdateAdminBooking
} from '../hooks/useAdminQueries';
import type { AdminBooking } from '../types';
import { BookingStatusBadge } from './StatusBadge';

interface BookingDetailModalProps {
  booking: AdminBooking;
  onClose: () => void;
}

export function BookingDetailModal({
  booking,
  onClose
}: BookingDetailModalProps) {
  const resourcesQuery = useResources();
  const updateMutation = useUpdateAdminBooking();
  const cancelMutation = useCancelAdminBooking();
  const completeMutation = useCompleteAdminBooking();
  const noShowMutation = useNoShowAdminBooking();

  const [isEditing, setIsEditing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [resourceCode, setResourceCode] = useState<ResourceCode>(
    booking.resourceCode
  );
  const [date, setDate] = useState(booking.date);
  const [startTime, setStartTime] = useState(booking.startTime);
  const [durationMinutes, setDurationMinutes] = useState(
    booking.durationMinutes
  );
  const [memberCount, setMemberCount] = useState(booking.memberCount);
  const [name, setName] = useState(booking.customer.name);
  const [phone, setPhone] = useState(booking.customer.phone);
  const [selectedGame, setSelectedGame] = useState(booking.selectedGame || '');
  const [notes, setNotes] = useState(booking.notes || '');

  const isConfirmed = booking.status === 'CONFIRMED';
  const isBusy =
    updateMutation.isPending ||
    cancelMutation.isPending ||
    completeMutation.isPending ||
    noShowMutation.isPending;

  const activeResource = resourcesQuery.data?.find(
    (r) => r.code === resourceCode
  );

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await updateMutation.mutateAsync({
        id: booking.id,
        payload: {
          resourceCode,
          date,
          startTime,
          durationMinutes: Number(durationMinutes),
          memberCount: Number(memberCount),
          customer: { name: name.trim(), phone: phone.trim() },
          selectedGame:
            resourceCode === 'MULTI_GAME' ? selectedGame || null : null,
          notes: notes.trim()
        }
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update booking.'
      );
    }
  };

  const handleCancel = async () => {
    setErrorMsg(null);
    if (cancelReason.trim().length < 2) {
      setErrorMsg('Please enter a brief cancellation reason.');
      return;
    }
    try {
      await cancelMutation.mutateAsync({
        id: booking.id,
        reason: cancelReason.trim()
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to cancel booking.'
      );
    }
  };

  const handleStatusAction = async (type: 'complete' | 'no-show') => {
    setErrorMsg(null);
    try {
      if (type === 'complete') {
        await completeMutation.mutateAsync(booking.id);
      } else {
        await noShowMutation.mutateAsync(booking.id);
      }
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update booking status.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-detail-title"
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#12161f] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-800 bg-[#12161f] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <h2
              id="booking-detail-title"
              className="font-mono text-base font-bold text-emerald-400"
            >
              {booking.bookingReference}
            </h2>
            <BookingStatusBadge status={booking.status} />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!isEditing ? (
            <>
              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-xs">
                <div>
                  <dt className="text-zinc-400">Customer</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-white">
                    {booking.customer.name}
                  </dd>
                  <dd className="text-zinc-300">{booking.customer.phone}</dd>
                </div>
                <div>
                  <dt className="text-zinc-400">System &amp; Source</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-white">
                    {booking.resourceCode === 'GTA6' ? 'GTA 6' : 'Multi-Game PS'}
                  </dd>
                  <dd className="text-zinc-400">{booking.source}</dd>
                </div>
                <div>
                  <dt className="text-zinc-400">Date &amp; Time</dt>
                  <dd className="mt-0.5 font-medium text-white">
                    {booking.date}
                  </dd>
                  <dd className="text-zinc-300">
                    {formatTime12h(booking.startTime)} –{' '}
                    {formatTime12h(booking.endTime)} ({booking.durationMinutes}{' '}
                    mins)
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-400">Members &amp; Expected</dt>
                  <dd className="mt-0.5 font-medium text-white">
                    {booking.memberCount}{' '}
                    {booking.memberCount === 1 ? 'person' : 'people'}
                  </dd>
                  <dd className="font-bold text-emerald-400">
                    ₹{booking.pricingSnapshot.totalAmount}
                  </dd>
                </div>
                {booking.selectedGame && (
                  <div className="col-span-2">
                    <dt className="text-zinc-400">Preferred Game</dt>
                    <dd className="mt-0.5 text-cyan-300">{booking.selectedGame}</dd>
                  </div>
                )}
                {booking.notes && (
                  <div className="col-span-2">
                    <dt className="text-zinc-400">Notes</dt>
                    <dd className="mt-0.5 text-zinc-200">{booking.notes}</dd>
                  </div>
                )}
                {booking.cancellation?.reason && (
                  <div className="col-span-2 border-t border-zinc-800 pt-2">
                    <dt className="text-rose-300">Cancellation Reason</dt>
                    <dd className="mt-0.5 text-zinc-200">
                      {booking.cancellation.reason}
                    </dd>
                  </div>
                )}
              </dl>

              {isConfirmed && !confirmCancel && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleStatusAction('complete')}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark Completed
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleStatusAction('no-show')}
                    >
                      <UserX className="h-4 w-4" />
                      Mark No-Show
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setIsEditing(true)}
                    >
                      Edit Booking
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setConfirmCancel(true)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Cancel Booking
                    </Button>
                  </div>
                </div>
              )}

              {isConfirmed && confirmCancel && (
                <div className="space-y-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5">
                  <p className="text-xs font-semibold text-rose-200">
                    Confirm cancellation? This frees the slot immediately.
                  </p>
                  <input
                    type="text"
                    placeholder="Cancellation reason (required)"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="h-10 w-full rounded-xl border border-rose-500/40 bg-zinc-900 px-3 text-sm text-white"
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth
                      disabled={isBusy}
                      onClick={() => setConfirmCancel(false)}
                    >
                      Keep Booking
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      fullWidth
                      disabled={isBusy}
                      onClick={handleCancel}
                    >
                      {cancelMutation.isPending
                        ? 'Cancelling...'
                        : 'Confirm Cancel'}
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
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
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-300">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-300">Start</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-300">
                    Duration (m)
                  </label>
                  <input
                    type="number"
                    min={15}
                    step={15}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-300">Members</label>
                  <input
                    type="number"
                    min={1}
                    max={activeResource?.maxMembersPerBooking ?? 4}
                    value={memberCount}
                    onChange={(e) => setMemberCount(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-300">Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-300">Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  />
                </div>
              </div>

              {resourceCode === 'MULTI_GAME' && activeResource && (
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-300">
                    Preferred Game
                  </label>
                  <select
                    value={selectedGame}
                    onChange={(e) => setSelectedGame(e.target.value)}
                    className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  >
                    <option value="">None</option>
                    {activeResource.gameList.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs text-zinc-300">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  variant="secondary"
                  fullWidth
                  disabled={isBusy}
                  onClick={() => setIsEditing(false)}
                >
                  Back
                </Button>
                <Button type="submit" fullWidth disabled={isBusy}>
                  {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
