import { useEffect, useMemo, useState } from 'react';
import { Clock, Gamepad2, Phone, ShieldCheck, Users } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { BookingConfirmation } from '../features/booking/components/BookingConfirmation';
import { BookingFormModal } from '../features/booking/components/BookingFormModal';
import { DateStrip } from '../features/booking/components/DateStrip';
import { ResourceSelector } from '../features/booking/components/ResourceSelector';
import { SlotGrid } from '../features/booking/components/SlotGrid';
import {
  useAvailability,
  usePublicConfig,
  useResources
} from '../features/booking/hooks/useBookingQueries';
import type {
  AvailabilitySlot,
  ConfirmedBooking,
  ResourceCode
} from '../features/booking/types';
import {
  buildDateOptions,
  formatReadableDate,
  formatTime12h
} from '../features/booking/utils/dateAndPrice';

export function BookingLandingPage() {
  const configQuery = usePublicConfig();
  const resourcesQuery = useResources();

  const [selectedCode, setSelectedCode] = useState<ResourceCode>('GTA6');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [activeSlot, setActiveSlot] = useState<AvailabilitySlot | null>(null);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] =
    useState<ConfirmedBooking | null>(null);

  const config = configQuery.data;
  const resources = resourcesQuery.data;

  const dateOptions = useMemo(() => {
    if (!config) return [];
    return buildDateOptions(
      config.timezone,
      config.maxAdvanceBookingDays,
      config.closedDates,
      config.operatingDays
    );
  }, [config]);

  useEffect(() => {
    if (!selectedDate && dateOptions.length > 0) {
      const firstOpen = dateOptions.find((d) => !d.isClosed) ?? dateOptions[0];
      setSelectedDate(firstOpen.dateStr);
    }
  }, [dateOptions, selectedDate]);

  useEffect(() => {
    if (resources && resources.length > 0) {
      const exists = resources.some((r) => r.code === selectedCode);
      if (!exists) {
        setSelectedCode(resources[0].code);
      }
    }
  }, [resources, selectedCode]);

  const availabilityQuery = useAvailability(selectedDate, selectedCode);

  const selectedResource = useMemo(
    () => resources?.find((r) => r.code === selectedCode) ?? null,
    [resources, selectedCode]
  );

  const handleSelectResource = (code: ResourceCode) => {
    setSelectedCode(code);
    setActiveSlot(null);
    setConflictNotice(null);
  };

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    setActiveSlot(null);
    setConflictNotice(null);
  };

  const handleSelectSlot = (slot: AvailabilitySlot) => {
    setConflictNotice(null);
    setActiveSlot(slot);
  };

  const handleSlotConflict = (message: string) => {
    setActiveSlot(null);
    setConflictNotice(message);
    void availabilityQuery.refetch();
  };

  const handleConfirmed = (booking: ConfirmedBooking) => {
    setActiveSlot(null);
    setConflictNotice(null);
    setConfirmedBooking(booking);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookAnother = () => {
    setConfirmedBooking(null);
    setActiveSlot(null);
    setConflictNotice(null);
    void availabilityQuery.refetch();
  };

  const isBootLoading = configQuery.isLoading || resourcesQuery.isLoading;
  const isBootError = configQuery.isError || resourcesQuery.isError;

  return (
    <div className="min-h-dvh bg-[#0b0d12] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-[#0b0d12]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <Gamepad2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">
                {config?.shopName || 'Gaming Zone'}
              </h1>
              <p className="text-xs text-zinc-400">Instant Slot Reservation</p>
            </div>
          </div>

          {config?.shopContact && (
            <a
              href={`tel:${config.shopContact.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-white"
            >
              <Phone className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span className="hidden sm:inline">{config.shopContact}</span>
              <span className="sm:hidden">Call</span>
            </a>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 sm:py-8">
        {isBootLoading ? (
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/60" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="h-44 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/60" />
              <div className="h-44 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/60" />
            </div>
          </div>
        ) : isBootError || !config || !resources ? (
          <Card className="mx-auto max-w-md text-center space-y-4 py-8">
            <h2 className="text-lg font-bold text-white">
              Unable to load booking options
            </h2>
            <p className="text-sm text-zinc-400">
              Please check your connection and try again.
            </p>
            <Button
              onClick={() => {
                void configQuery.refetch();
                void resourcesQuery.refetch();
              }}
            >
              Retry
            </Button>
          </Card>
        ) : confirmedBooking ? (
          <BookingConfirmation
            booking={confirmedBooking}
            onBookAnother={handleBookAnother}
          />
        ) : (
          <div className="space-y-7">
            {/* Hero Intro */}
            <section className="space-y-2.5">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Book Your Gaming Slot
              </h2>
              <p className="max-w-2xl text-sm text-zinc-400">
                Select a PlayStation setup, pick your date and available slot, and
                pay directly at the counter.
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-xs text-zinc-300">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5">
                  <Clock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  {formatTime12h(config.openingTime)} – {formatTime12h(config.closingTime)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5">
                  <Users className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                  Max {config.maxVenueCapacity} people in venue
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  No login required
                </span>
              </div>
            </section>

            {/* Step 1: Resource Cards */}
            <ResourceSelector
              resources={resources}
              config={config}
              selectedCode={selectedCode}
              onSelect={handleSelectResource}
            />

            {/* Step 2 & 3 + Desktop Summary Side Panel */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-8">
                {selectedDate && (
                  <>
                    <DateStrip
                      dates={dateOptions}
                      selectedDate={selectedDate}
                      onSelectDate={handleSelectDate}
                    />
                    <SlotGrid
                      availability={availabilityQuery.data}
                      isLoading={availabilityQuery.isLoading}
                      isFetching={availabilityQuery.isFetching}
                      isError={availabilityQuery.isError}
                      errorMessage={
                        availabilityQuery.error instanceof Error
                          ? availabilityQuery.error.message
                          : undefined
                      }
                      selectedStartTime={activeSlot?.startTime ?? null}
                      conflictNotice={conflictNotice}
                      onSelectSlot={handleSelectSlot}
                      onRefresh={() => void availabilityQuery.refetch()}
                    />
                  </>
                )}
              </div>

              {/* Desktop summary & rules card */}
              <aside className="lg:col-span-4">
                <Card className="sticky top-20 space-y-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Your Selection
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-white">
                      {selectedResource?.name || selectedCode}
                    </h3>
                    {selectedDate && (
                      <p className="text-sm text-zinc-400">
                        {formatReadableDate(selectedDate, config.timezone)}
                      </p>
                    )}
                  </div>

                  {selectedResource && (
                    <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 text-xs text-zinc-300">
                      <div className="flex justify-between">
                        <span className="text-zinc-400">1st person / hr</span>
                        <span className="font-semibold text-white">
                          ₹{config.pricing[selectedResource.code].basePricePerHour}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Each extra person / hr</span>
                        <span className="font-semibold text-white">
                          +₹
                          {
                            config.pricing[selectedResource.code]
                              .additionalPersonPricePerHour
                          }
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Max group size</span>
                        <span className="font-semibold text-white">
                          Up to {selectedResource.maxMembersPerBooking} players
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Session length</span>
                        <span className="font-semibold text-white">
                          1 – {config.maxConsecutiveSlots} hrs
                        </span>
                      </div>
                    </div>
                  )}

                  <ul className="space-y-1.5 text-xs text-zinc-400">
                    <li>
                      • Online slots close {config.bookingCutoffMinutes} mins before
                      start time.
                    </li>
                    <li>
                      • Combined occupancy across both consoles is capped at{' '}
                      {config.maxVenueCapacity} people.
                    </li>
                    <li>• Tap any available time slot to enter details and confirm.</li>
                  </ul>
                </Card>
              </aside>
            </div>
          </div>
        )}
      </main>

      {activeSlot && selectedResource && selectedDate && config && (
        <BookingFormModal
          resource={selectedResource}
          config={config}
          date={selectedDate}
          slot={activeSlot}
          onClose={() => setActiveSlot(null)}
          onConfirmed={handleConfirmed}
          onSlotConflict={handleSlotConflict}
        />
      )}
    </div>
  );
}
