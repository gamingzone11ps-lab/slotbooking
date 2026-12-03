import { AlertCircle, Clock, RefreshCw, Users } from 'lucide-react';
import type { AvailabilitySlot, ResourceAvailability } from '../types';
import { formatTime12h } from '../utils/dateAndPrice';
import { Button } from '../../../components/ui/Button';

interface SlotGridProps {
  availability: ResourceAvailability | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  selectedStartTime: string | null;
  conflictNotice: string | null;
  onSelectSlot: (slot: AvailabilitySlot) => void;
  onRefresh: () => void;
}

function getSlotStatusLabel(slot: AvailabilitySlot): string {
  switch (slot.status) {
    case 'AVAILABLE':
      return `${slot.maxBookableMembers} ${slot.maxBookableMembers === 1 ? 'spot' : 'spots'} left`;
    case 'BOOKED':
      return 'Booked';
    case 'BLOCKED':
      return 'Unavailable';
    case 'UNAVAILABLE':
      if (slot.reason === 'CAPACITY_FULL') return 'Venue Full';
      if (slot.reason === 'CUTOFF_PASSED') return 'Cutoff Closed';
      if (slot.reason === 'SLOT_PASSED') return 'Passed';
      return 'Unavailable';
  }
}

export function SlotGrid({
  availability,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  selectedStartTime,
  conflictNotice,
  onSelectSlot,
  onRefresh
}: SlotGridProps) {
  return (
    <section aria-labelledby="choose-slot-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="choose-slot-heading"
          className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-400"
        >
          <Clock className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          3. Select Time Slot
        </h2>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-emerald-400' : ''}`}
            aria-hidden="true"
          />
          {isFetching ? 'Checking...' : 'Refresh'}
        </button>
      </div>

      {conflictNotice && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <p>{conflictNotice}</p>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/70"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-center space-y-3">
          <p className="text-sm text-rose-200">
            {errorMessage || 'Could not load slot availability.'}
          </p>
          <Button variant="secondary" size="sm" onClick={onRefresh}>
            Try Again
          </Button>
        </div>
      ) : availability?.isClosed ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#12161f] p-6 text-center space-y-1">
          <p className="text-base font-semibold text-white">
            Gaming Zone is closed on this date
          </p>
          <p className="text-sm text-zinc-400">
            Please choose another day from the date strip above.
          </p>
        </div>
      ) : !availability || availability.slots.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#12161f] p-6 text-center">
          <p className="text-sm text-zinc-400">No slots configured for this date.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {availability.slots.map((slot) => {
              const isAvailable = slot.status === 'AVAILABLE';
              const isSelected = isAvailable && slot.startTime === selectedStartTime;
              const statusLabel = getSlotStatusLabel(slot);

              return (
                <button
                  key={slot.startTime}
                  type="button"
                  disabled={!isAvailable}
                  aria-pressed={isSelected}
                  onClick={() => onSelectSlot(slot)}
                  className={`flex min-h-[76px] flex-col items-start justify-between rounded-xl border p-3 text-left transition-all ${
                    isSelected
                      ? 'border-emerald-400 bg-emerald-500/20 text-white ring-2 ring-emerald-400/40 cursor-pointer'
                      : isAvailable
                        ? 'border-zinc-700/80 bg-[#12161f] text-zinc-100 hover:border-emerald-500/60 hover:bg-[#171d29] cursor-pointer'
                        : 'border-zinc-800/70 bg-zinc-900/40 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={`text-sm font-bold ${
                        isAvailable ? 'text-white' : 'text-zinc-500'
                      }`}
                    >
                      {formatTime12h(slot.startTime)}
                    </span>
                    {isSelected && (
                      <span className="rounded bg-emerald-400 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-950">
                        Selected
                      </span>
                    )}
                  </div>

                  <div className="flex w-full items-center justify-between text-[11px]">
                    <span
                      className={
                        isSelected
                          ? 'font-medium text-emerald-200'
                          : isAvailable
                            ? 'font-medium text-emerald-400'
                            : slot.status === 'BOOKED'
                              ? 'font-medium text-zinc-400'
                              : 'text-zinc-500'
                      }
                    >
                      {statusLabel}
                    </span>
                    {isAvailable && slot.maxConsecutiveHours > 1 && (
                      <span className="text-zinc-500">
                        up to {slot.maxConsecutiveHours}h
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-emerald-500/70 bg-emerald-500/20" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-zinc-700 bg-zinc-900/80" />
              Booked / Unavailable
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
              Shared {availability.maxVenueCapacity}-person venue limit
            </span>
          </div>
        </>
      )}
    </section>
  );
}
