import type { ResourcePricing } from '../types';

export interface DateOption {
  dateStr: string;
  shortDay: string;
  dayNumber: string;
  monthShort: string;
  relativeLabel: string | null;
  isClosed: boolean;
}

function getDatePartsInTimezone(date: Date, timezone: string) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(date); // YYYY-MM-DD
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

export function getTodayInTimezone(timezone: string): string {
  return getDatePartsInTimezone(new Date(), timezone);
}

export function buildDateOptions(
  timezone: string,
  maxAdvanceBookingDays: number,
  closedDates: string[],
  operatingDays: number[]
): DateOption[] {
  const todayStr = getTodayInTimezone(timezone);
  const closedSet = new Set(closedDates);
  const operatingSet = new Set(operatingDays);

  const options: DateOption[] = [];
  for (let i = 0; i < maxAdvanceBookingDays; i += 1) {
    const dateStr = addDaysToIsoDate(todayStr, i);
    const [y, m, d] = dateStr.split('-').map(Number);
    const utcNoon = new Date(Date.UTC(y, m - 1, d, 6, 30)); // 12:00 IST
    const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

    const shortDay = new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      weekday: 'short'
    }).format(utcNoon);

    const monthShort = new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      month: 'short'
    }).format(utcNoon);

    const isClosed = closedSet.has(dateStr) || !operatingSet.has(dayOfWeek);

    options.push({
      dateStr,
      shortDay,
      dayNumber: String(d),
      monthShort,
      relativeLabel: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : null,
      isClosed
    });
  }

  return options;
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export function formatReadableDate(dateStr: string, timezone: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcNoon = new Date(Date.UTC(y, m - 1, d, 6, 30));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(utcNoon);
}

export function calculatePricePreview(
  pricing: ResourcePricing,
  memberCount: number,
  durationMinutes: number
) {
  const extraMembers = Math.max(0, memberCount - 1);
  const hourlyRate =
    pricing.basePricePerHour +
    extraMembers * pricing.additionalPersonPricePerHour;
  const hours = durationMinutes / 60;
  const totalAmount = Math.round((hourlyRate * durationMinutes) / 60);

  return {
    basePricePerHour: pricing.basePricePerHour,
    additionalPersonPricePerHour: pricing.additionalPersonPricePerHour,
    extraMembers,
    hourlyRate,
    hours,
    totalAmount
  };
}
