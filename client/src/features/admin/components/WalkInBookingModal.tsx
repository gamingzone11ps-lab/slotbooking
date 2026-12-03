import { useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { useResources } from '../../booking/hooks/useBookingQueries';
import type { ResourceCode } from '../../booking/types';
import { useCreateAdminBooking } from '../hooks/useAdminQueries';

interface WalkInBookingModalProps {
  defaultDate: string;
  defaultResourceCode?: ResourceCode;
  defaultStartTime?: string;
  onClose: () => void;
}

export function WalkInBookingModal({
  defaultDate,
  defaultResourceCode = 'GTA6',
  defaultStartTime = '17:00',
  onClose
}: WalkInBookingModalProps) {
  const resourcesQuery = useResources();
  const createMutation = useCreateAdminBooking();

  const [resourceCode, setResourceCode] =
    useState<ResourceCode>(defaultResourceCode);
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState(defaultStartTime);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [memberCount, setMemberCount] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedGame, setSelectedGame] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeResource = resourcesQuery.data?.find(
    (r) => r.code === resourceCode
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await createMutation.mutateAsync({
        resourceCode,
        date,
        startTime,
        durationMinutes: Number(durationMinutes),
        memberCount: Number(memberCount),
        customer: { name: name.trim(), phone: phone.trim() },
        selectedGame:
          resourceCode === 'MULTI_GAME' && selectedGame ? selectedGame : null,
        notes: notes.trim()
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not create walk-in booking.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkin-modal-title"
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#12161f] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-800 bg-[#12161f] px-5 py-3.5">
          <h2 id="walkin-modal-title" className="text-base font-bold text-white">
            Create Walk-In / Manual Booking
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-300">
                Gaming System
              </label>
              <select
                value={resourceCode}
                onChange={(e) => setResourceCode(e.target.value as ResourceCode)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              >
                <option value="GTA6">GTA 6</option>
                <option value="MULTI_GAME">Multi-Game PS</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-300">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-300">
                Start Time
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-300">
                Duration (mins)
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              >
                <option value={30}>30 mins</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
                <option value={120}>2 hours</option>
                <option value={180}>3 hours</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-300">
                Members
              </label>
              <input
                type="number"
                min={1}
                max={activeResource?.maxMembersPerBooking ?? 4}
                required
                value={memberCount}
                onChange={(e) => setMemberCount(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-300">
                Customer Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-300">
                Mobile Number
              </label>
              <input
                type="tel"
                required
                placeholder="10-digit mobile"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              />
            </div>
          </div>

          {resourceCode === 'MULTI_GAME' && activeResource && (
            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-300">
                Preferred Game (optional)
              </label>
              <select
                value={selectedGame}
                onChange={(e) => setSelectedGame(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
              >
                <option value="">None specified</option>
                {activeResource.gameList.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-medium text-zinc-300">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Walk-in counter note"
              className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
            />
          </div>

          <div className="flex gap-2.5 pt-1">
            <Button variant="secondary" fullWidth onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" fullWidth disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Create Booking'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
