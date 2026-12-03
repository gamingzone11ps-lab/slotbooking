import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Save,
  Trash2
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { AdminShell } from '../features/admin/components/AdminShell';
import { VenueQrCard } from '../features/admin/components/VenueQrCard';
import {
  useAdminSettings,
  useUpdateAdminResource,
  useUpdateAdminSettings
} from '../features/admin/hooks/useAdminQueries';
import type { SettingsWarning } from '../features/admin/types';

const WEEKDAYS = [
  { day: 0, label: 'Sun' },
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' }
];

export function AdminSettingsPage() {
  const settingsQuery = useAdminSettings();
  const updateSettingsMutation = useUpdateAdminSettings();
  const updateResourceMutation = useUpdateAdminResource();

  const [shopName, setShopName] = useState('');
  const [shopContact, setShopContact] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [openingTime, setOpeningTime] = useState('10:00');
  const [closingTime, setClosingTime] = useState('23:00');
  const [operatingDays, setOperatingDays] = useState<number[]>([
    0, 1, 2, 3, 4, 5, 6
  ]);
  const [closedDates, setClosedDates] = useState<string[]>([]);
  const [newClosedDate, setNewClosedDate] = useState('');
  const [slotDurationMinutes, setSlotDurationMinutes] = useState(60);
  const [maxConsecutiveSlots, setMaxConsecutiveSlots] = useState(3);
  const [maxVenueCapacity, setMaxVenueCapacity] = useState(6);
  const [maxAdvanceBookingDays, setMaxAdvanceBookingDays] = useState(7);
  const [bookingCutoffMinutes, setBookingCutoffMinutes] = useState(15);
  const [gtaBase, setGtaBase] = useState(150);
  const [gtaExtra, setGtaExtra] = useState(30);
  const [multiBase, setMultiBase] = useState(160);
  const [multiExtra, setMultiExtra] = useState(60);

  const [multiGames, setMultiGames] = useState<string[]>([]);
  const [newGameTitle, setNewGameTitle] = useState('');
  const [gtaMaxMembers, setGtaMaxMembers] = useState(4);
  const [multiMaxMembers, setMultiMaxMembers] = useState(4);

  const [warnings, setWarnings] = useState<SettingsWarning[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!settingsQuery.data) return;
    const { settings, resources } = settingsQuery.data;
    setShopName(settings.shopName);
    setShopContact(settings.shopContact);
    setShopAddress(settings.shopAddress || '');
    setOpeningTime(settings.openingTime);
    setClosingTime(settings.closingTime);
    setOperatingDays(settings.operatingDays);
    setClosedDates(settings.closedDates);
    setSlotDurationMinutes(settings.slotDurationMinutes);
    setMaxConsecutiveSlots(settings.maxConsecutiveSlots);
    setMaxVenueCapacity(settings.maxVenueCapacity);
    setMaxAdvanceBookingDays(settings.maxAdvanceBookingDays);
    setBookingCutoffMinutes(settings.bookingCutoffMinutes);
    setGtaBase(settings.pricing.GTA6.basePricePerHour);
    setGtaExtra(settings.pricing.GTA6.additionalPersonPricePerHour);
    setMultiBase(settings.pricing.MULTI_GAME.basePricePerHour);
    setMultiExtra(settings.pricing.MULTI_GAME.additionalPersonPricePerHour);

    const gta = resources.find((r) => r.code === 'GTA6');
    const multi = resources.find((r) => r.code === 'MULTI_GAME');
    if (gta) setGtaMaxMembers(gta.maxMembersPerBooking);
    if (multi) {
      setMultiGames(multi.gameList);
      setMultiMaxMembers(multi.maxMembersPerBooking);
    }
  }, [settingsQuery.data]);

  const toggleDay = (day: number) => {
    setOperatingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    setWarnings([]);

    try {
      const res = await updateSettingsMutation.mutateAsync({
        shopName,
        shopContact,
        shopAddress,
        openingTime,
        closingTime,
        operatingDays,
        closedDates,
        slotDurationMinutes: Number(slotDurationMinutes),
        maxConsecutiveSlots: Number(maxConsecutiveSlots),
        maxVenueCapacity: Number(maxVenueCapacity),
        maxAdvanceBookingDays: Number(maxAdvanceBookingDays),
        bookingCutoffMinutes: Number(bookingCutoffMinutes),
        pricing: {
          GTA6: {
            basePricePerHour: Number(gtaBase),
            additionalPersonPricePerHour: Number(gtaExtra)
          },
          MULTI_GAME: {
            basePricePerHour: Number(multiBase),
            additionalPersonPricePerHour: Number(multiExtra)
          }
        }
      });
      setWarnings(res.warnings || []);
      setFeedback('Venue settings saved.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save venue settings.'
      );
    }
  };

  const handleSaveResources = async () => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await Promise.all([
        updateResourceMutation.mutateAsync({
          code: 'GTA6',
          payload: { maxMembersPerBooking: Number(gtaMaxMembers) }
        }),
        updateResourceMutation.mutateAsync({
          code: 'MULTI_GAME',
          payload: {
            gameList: multiGames,
            maxMembersPerBooking: Number(multiMaxMembers)
          }
        })
      ]);
      setFeedback('Gaming system limits & game list updated.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update gaming systems.'
      );
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Venue &amp; Pricing Settings
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400">
            Configure hours, capacity, pricing, closed dates, and Multi-Game PS titles.
          </p>
        </div>

        {errorMsg && (
          <Card className="border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            {errorMsg}
          </Card>
        )}

        {feedback && (
          <Card className="flex items-center gap-2 border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{feedback}</span>
          </Card>
        )}

        {warnings.length > 0 && (
          <Card className="space-y-2 border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              <span>
                {warnings.length} existing confirmed booking(s) are affected by
                the new rules (left untouched):
              </span>
            </div>
            <ul className="space-y-1 pl-6 list-disc">
              {warnings.map((w) => (
                <li key={w.bookingReference}>
                  <span className="font-mono font-bold">
                    {w.bookingReference}
                  </span>{' '}
                  ({w.date} {w.startTime}–{w.endTime}): {w.issue}
                </li>
              ))}
            </ul>
          </Card>
        )}

        {settingsQuery.isLoading ? (
          <Card className="p-6 text-center text-sm text-zinc-400">
            Loading settings...
          </Card>
        ) : (
          <>
            <form onSubmit={handleSaveSettings} className="space-y-6">
              {/* Shop Info */}
              <Card className="space-y-4">
                <h2 className="text-base font-bold text-white">Shop Details</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Shop Name
                    </label>
                    <input
                      type="text"
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Contact Phone
                    </label>
                    <input
                      type="text"
                      required
                      value={shopContact}
                      onChange={(e) => setShopContact(e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Address (optional)
                    </label>
                    <input
                      type="text"
                      value={shopAddress}
                      onChange={(e) => setShopAddress(e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                </div>
              </Card>

              {/* Hours & Rules */}
              <Card className="space-y-4">
                <h2 className="text-base font-bold text-white">
                  Operating Hours, Capacity &amp; Rules
                </h2>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Opening Time
                    </label>
                    <input
                      type="time"
                      value={openingTime}
                      onChange={(e) => setOpeningTime(e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Closing Time
                    </label>
                    <input
                      type="time"
                      value={closingTime}
                      onChange={(e) => setClosingTime(e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Max Venue Capacity
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={maxVenueCapacity}
                      onChange={(e) =>
                        setMaxVenueCapacity(Number(e.target.value))
                      }
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Slot Duration (mins)
                    </label>
                    <input
                      type="number"
                      min={15}
                      step={15}
                      value={slotDurationMinutes}
                      onChange={(e) =>
                        setSlotDurationMinutes(Number(e.target.value))
                      }
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Max Consecutive Slots
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={maxConsecutiveSlots}
                      onChange={(e) =>
                        setMaxConsecutiveSlots(Number(e.target.value))
                      }
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Advance Window (days)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={maxAdvanceBookingDays}
                      onChange={(e) =>
                        setMaxAdvanceBookingDays(Number(e.target.value))
                      }
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-zinc-300">
                      Booking Cutoff (mins)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={240}
                      value={bookingCutoffMinutes}
                      onChange={(e) =>
                        setBookingCutoffMinutes(Number(e.target.value))
                      }
                      className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                    />
                  </div>
                </div>

                {/* Operating Days */}
                <div className="space-y-1.5">
                  <span className="block text-xs text-zinc-300">
                    Operating Days
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((w) => {
                      const active = operatingDays.includes(w.day);
                      return (
                        <button
                          key={w.day}
                          type="button"
                          onClick={() => toggleDay(w.day)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                            active
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                              : 'border-zinc-800 bg-zinc-900 text-zinc-500'
                          }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Closed Holidays */}
                <div className="space-y-2">
                  <span className="block text-xs text-zinc-300">
                    Closed Dates / Holidays
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={newClosedDate}
                      onChange={(e) => setNewClosedDate(e.target.value)}
                      className="h-9 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (
                          newClosedDate &&
                          !closedDates.includes(newClosedDate)
                        ) {
                          setClosedDates((prev) =>
                            [...prev, newClosedDate].sort()
                          );
                          setNewClosedDate('');
                        }
                      }}
                    >
                      Add Holiday
                    </Button>
                  </div>
                  {closedDates.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {closedDates.map((d) => (
                        <span
                          key={d}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200"
                        >
                          {d}
                          <button
                            type="button"
                            aria-label={`Remove ${d}`}
                            onClick={() =>
                              setClosedDates((prev) =>
                                prev.filter((x) => x !== d)
                              )
                            }
                            className="text-zinc-400 hover:text-rose-400 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Card>

              {/* Pricing */}
              <Card className="space-y-4">
                <h2 className="text-base font-bold text-white">
                  Hourly Pricing (INR ₹)
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 space-y-3">
                    <h3 className="text-sm font-semibold text-white">GTA 6</h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-xs text-zinc-400">
                          1st Person / hr
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={gtaBase}
                          onChange={(e) => setGtaBase(Number(e.target.value))}
                          className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs text-zinc-400">
                          Extra Person / hr
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={gtaExtra}
                          onChange={(e) => setGtaExtra(Number(e.target.value))}
                          className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 space-y-3">
                    <h3 className="text-sm font-semibold text-white">
                      Multi-Game PS
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-xs text-zinc-400">
                          1st Person / hr
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={multiBase}
                          onChange={(e) => setMultiBase(Number(e.target.value))}
                          className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs text-zinc-400">
                          Extra Person / hr
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={multiExtra}
                          onChange={(e) =>
                            setMultiExtra(Number(e.target.value))
                          }
                          className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={updateSettingsMutation.isPending}
                  >
                    <Save className="h-4 w-4" />
                    {updateSettingsMutation.isPending
                      ? 'Saving...'
                      : 'Save Venue Settings'}
                  </Button>
                </div>
              </Card>
            </form>

            {/* Systems & Multi-Game Title List */}
            <Card className="space-y-4">
              <h2 className="text-base font-bold text-white">
                System Player Caps &amp; Multi-Game PS Titles
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-300">
                    GTA 6 Max Players per Booking
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={maxVenueCapacity}
                    value={gtaMaxMembers}
                    onChange={(e) => setGtaMaxMembers(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-300">
                    Multi-Game PS Max Players per Booking
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={maxVenueCapacity}
                    value={multiMaxMembers}
                    onChange={(e) => setMultiMaxMembers(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs text-zinc-300">
                  Multi-Game PS Collection ({multiGames.length} titles)
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add game title..."
                    value={newGameTitle}
                    onChange={(e) => setNewGameTitle(e.target.value)}
                    className="h-10 flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
                  />
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const trimmed = newGameTitle.trim();
                      if (trimmed && !multiGames.includes(trimmed)) {
                        setMultiGames((prev) => [...prev, trimmed]);
                        setNewGameTitle('');
                      }
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {multiGames.map((title) => (
                    <span
                      key={title}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200"
                    >
                      {title}
                      <button
                        type="button"
                        aria-label={`Remove ${title}`}
                        onClick={() =>
                          setMultiGames((prev) =>
                            prev.filter((g) => g !== title)
                          )
                        }
                        className="text-zinc-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  variant="secondary"
                  disabled={updateResourceMutation.isPending}
                  onClick={handleSaveResources}
                >
                  <Save className="h-4 w-4" />
                  {updateResourceMutation.isPending
                    ? 'Updating...'
                    : 'Save Systems & Game List'}
                </Button>
              </div>
            </Card>

            <VenueQrCard shopName={shopName || 'Gaming Zone'} />
          </>
        )}
      </div>
    </AdminShell>
  );
}
