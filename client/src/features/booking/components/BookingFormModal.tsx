import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Clock, IndianRupee, Minus, Plus, Users, X } from 'lucide-react';
import { ApiError } from '../../../services/apiClient';
import { Button } from '../../../components/ui/Button';
import { useCreateBooking } from '../hooks/useBookingQueries';
import {
  bookingFormSchema,
  type BookingFormValues
} from '../schemas/bookingFormSchema';
import type {
  AvailabilitySlot,
  ConfirmedBooking,
  PublicConfig,
  ResourceItem
} from '../types';
import {
  calculatePricePreview,
  formatReadableDate,
  formatTime12h
} from '../utils/dateAndPrice';

interface BookingFormModalProps {
  resource: ResourceItem;
  config: PublicConfig;
  date: string;
  slot: AvailabilitySlot;
  onClose: () => void;
  onConfirmed: (booking: ConfirmedBooking) => void;
  onSlotConflict: (message: string) => void;
}

export function BookingFormModal({
  resource,
  config,
  date,
  slot,
  onClose,
  onConfirmed,
  onSlotConflict
}: BookingFormModalProps) {
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [submitError, setSubmitError] = useState<string | null>(null);
  const createBookingMutation = useCreateBooking();

  const defaultDuration = slot.durationOptions[0]?.durationMinutes ?? 60;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors }
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      name: '',
      phone: '',
      durationMinutes: defaultDuration,
      memberCount: 1,
      selectedGame: '',
      notes: ''
    }
  });

  const durationMinutes = watch('durationMinutes');
  const memberCount = watch('memberCount');

  const activeDurationOption =
    slot.durationOptions.find((d) => d.durationMinutes === durationMinutes) ??
    slot.durationOptions[0];

  const maxAllowedMembers = activeDurationOption?.maxBookableMembers ?? 1;

  useEffect(() => {
    if (memberCount > maxAllowedMembers) {
      setValue('memberCount', maxAllowedMembers, { shouldValidate: true });
    }
  }, [maxAllowedMembers, memberCount, setValue]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !createBookingMutation.isPending) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createBookingMutation.isPending, onClose]);

  const pricing = config.pricing[resource.code];
  const pricePreview = calculatePricePreview(
    pricing,
    Math.min(memberCount, maxAllowedMembers),
    durationMinutes
  );

  const onSubmit = async (values: BookingFormValues) => {
    setSubmitError(null);
    try {
      const result = await createBookingMutation.mutateAsync({
        idempotencyKey,
        resourceCode: resource.code,
        date,
        startTime: slot.startTime,
        durationMinutes: values.durationMinutes,
        customer: {
          name: values.name.trim(),
          phone: values.phone.trim()
        },
        memberCount: values.memberCount,
        selectedGame:
          resource.code === 'MULTI_GAME' && values.selectedGame
            ? values.selectedGame
            : null,
        notes: values.notes?.trim() || ''
      });
      onConfirmed(result.booking);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        onSlotConflict(err.message);
        return;
      }
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not complete your booking. Please try again.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={() => {
        if (!createBookingMutation.isPending) onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#12161f] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-800 bg-[#12161f]/95 px-4 py-3.5 sm:px-5 backdrop-blur">
          <div>
            <h2 id="booking-modal-title" className="text-base sm:text-lg font-bold text-white">
              Complete Booking
            </h2>
            <p className="text-xs text-zinc-400">
              {resource.name} · {formatReadableDate(date, config.timezone)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={createBookingMutation.isPending}
            aria-label="Close booking form"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 p-4 sm:p-5" noValidate>
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <p>{submitError}</p>
            </div>
          )}

          {/* Duration Selection */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Clock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Session Duration (from {formatTime12h(slot.startTime)})
            </label>
            <div className="grid grid-cols-3 gap-2">
              {slot.durationOptions.map((opt) => {
                const active = opt.durationMinutes === durationMinutes;
                return (
                  <button
                    key={opt.durationMinutes}
                    type="button"
                    onClick={() =>
                      setValue('durationMinutes', opt.durationMinutes, {
                        shouldValidate: true
                      })
                    }
                    className={`rounded-xl border px-3 py-2.5 text-center transition-all cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15 text-white ring-1 ring-emerald-500/40'
                        : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-sm font-bold">
                      {opt.hours} {opt.hours === 1 ? 'Hour' : 'Hours'}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      till {formatTime12h(opt.endTime)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Member Count Stepper */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Users className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Number of Members
              </label>
              <span className="text-xs text-zinc-400">
                Max {maxAllowedMembers} for this slot
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 p-2">
              <button
                type="button"
                aria-label="Decrease members"
                disabled={memberCount <= 1}
                onClick={() =>
                  setValue('memberCount', Math.max(1, memberCount - 1), {
                    shouldValidate: true
                  })
                }
                className="flex h-10 w-12 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800 text-white hover:bg-zinc-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="text-center">
                <span className="text-lg font-bold text-white">{memberCount}</span>
                <span className="ml-1.5 text-sm text-zinc-400">
                  {memberCount === 1 ? 'person' : 'people'}
                </span>
              </div>

              <button
                type="button"
                aria-label="Increase members"
                disabled={memberCount >= maxAllowedMembers}
                onClick={() =>
                  setValue(
                    'memberCount',
                    Math.min(maxAllowedMembers, memberCount + 1),
                    { shouldValidate: true }
                  )
                }
                className="flex h-10 w-12 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800 text-white hover:bg-zinc-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {maxAllowedMembers < resource.maxMembersPerBooking && (
              <p className="text-xs text-amber-300/90">
                Capped at {maxAllowedMembers} due to the venue&apos;s{' '}
                {config.maxVenueCapacity}-person occupancy limit during this time.
              </p>
            )}
          </div>

          {/* Customer Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="customer-name"
              className="block text-sm font-medium text-zinc-200"
            >
              Your Name <span className="text-rose-400">*</span>
            </label>
            <input
              id="customer-name"
              type="text"
              autoComplete="name"
              placeholder="e.g. Maverick"
              aria-invalid={Boolean(errors.name)}
              className="h-11 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500"
              {...register('name')}
            />
            {errors.name && (
              <p className="text-xs text-rose-400">{errors.name.message}</p>
            )}
          </div>

          {/* Mobile Number */}
          <div className="space-y-1.5">
            <label
              htmlFor="customer-phone"
              className="block text-sm font-medium text-zinc-200"
            >
              Mobile Number <span className="text-rose-400">*</span>
            </label>
            <input
              id="customer-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="10-digit mobile number"
              aria-invalid={Boolean(errors.phone)}
              className="h-11 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500"
              {...register('phone')}
            />
            {errors.phone && (
              <p className="text-xs text-rose-400">{errors.phone.message}</p>
            )}
          </div>

          {/* Optional Game Selection for Multi-Game PS */}
          {resource.code === 'MULTI_GAME' && resource.gameList.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="selected-game"
                className="block text-sm font-medium text-zinc-200"
              >
                Preferred Game <span className="text-xs text-zinc-400">(optional)</span>
              </label>
              <select
                id="selected-game"
                className="h-11 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white focus:border-emerald-500"
                {...register('selectedGame')}
              >
                <option value="">Decide at the counter</option>
                {resource.gameList.map((game) => (
                  <option key={game} value={game}>
                    {game}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Optional Notes */}
          <div className="space-y-1.5">
            <label
              htmlFor="booking-notes"
              className="block text-sm font-medium text-zinc-200"
            >
              Notes <span className="text-xs text-zinc-400">(optional)</span>
            </label>
            <input
              id="booking-notes"
              type="text"
              placeholder="Any request for the counter"
              aria-invalid={Boolean(errors.notes)}
              className="h-11 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500"
              {...register('notes')}
            />
            {errors.notes && (
              <p className="text-xs text-rose-400">{errors.notes.message}</p>
            )}
          </div>

          {/* Price Breakdown */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>1st person base rate</span>
              <span>₹{pricePreview.basePricePerHour}/hr</span>
            </div>
            {pricePreview.extraMembers > 0 && (
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>
                  Extra members ({pricePreview.extraMembers} × ₹
                  {pricePreview.additionalPersonPricePerHour}/hr)
                </span>
                <span>
                  ₹{pricePreview.extraMembers * pricePreview.additionalPersonPricePerHour}/hr
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Duration</span>
              <span>
                ₹{pricePreview.hourlyRate}/hr × {pricePreview.hours}{' '}
                {pricePreview.hours === 1 ? 'hr' : 'hrs'}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-zinc-800 pt-2">
              <div>
                <p className="text-sm font-semibold text-white">Total Payable at Shop</p>
                <p className="text-[11px] text-zinc-400">No online prepayment needed</p>
              </div>
              <div className="flex items-center text-xl font-bold text-emerald-400">
                <IndianRupee className="h-4 w-4" aria-hidden="true" />
                {pricePreview.totalAmount}
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              disabled={createBookingMutation.isPending}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={createBookingMutation.isPending}
            >
              {createBookingMutation.isPending
                ? 'Confirming...'
                : `Confirm Booking · ₹${pricePreview.totalAmount}`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
