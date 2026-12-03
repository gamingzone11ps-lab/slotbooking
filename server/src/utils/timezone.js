import { DateTime } from 'luxon';
import { AppError, ERROR_CODES } from './AppError.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseLocalDate(dateStr, timezone) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Date must be in YYYY-MM-DD format.'
    );
  }

  const dt = DateTime.fromFormat(dateStr, 'yyyy-MM-dd', { zone: timezone });
  if (!dt.isValid || dt.toISODate() !== dateStr) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Please provide a valid calendar date.'
    );
  }

  return dt.startOf('day');
}

export function parseLocalDateTime(dateStr, timeStr, timezone) {
  parseLocalDate(dateStr, timezone);

  if (typeof timeStr !== 'string' || !TIME_REGEX.test(timeStr)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Time must be in HH:mm (24-hour) format.'
    );
  }

  const dt = DateTime.fromFormat(`${dateStr} ${timeStr}`, 'yyyy-MM-dd HH:mm', {
    zone: timezone
  });

  if (!dt.isValid) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid date and time combination.'
    );
  }

  return {
    dt,
    utcDate: dt.toJSDate()
  };
}

export function getLocalDayInfo(dateStr, timezone) {
  const localDayStart = parseLocalDate(dateStr, timezone);
  const localDayEnd = localDayStart.plus({ days: 1 });

  return {
    dateStr,
    localDayStart,
    localDayEnd,
    dayStartUtc: localDayStart.toJSDate(),
    dayEndUtc: localDayEnd.toJSDate(),
    // Luxon weekday: 1 (Mon) .. 7 (Sun). Convert to JS 0 (Sun) .. 6 (Sat)
    dayOfWeek: localDayStart.weekday % 7
  };
}

export function getVenueTodayDateStr(timezone, now = new Date()) {
  return DateTime.fromJSDate(now, { zone: timezone }).toISODate();
}

export function getDayDifferenceFromToday(dateStr, timezone, now = new Date()) {
  const targetDay = parseLocalDate(dateStr, timezone);
  const todayStr = getVenueTodayDateStr(timezone, now);
  const todayStart = DateTime.fromFormat(todayStr, 'yyyy-MM-dd', {
    zone: timezone
  }).startOf('day');

  return Math.round(targetDay.diff(todayStart, 'days').days);
}

export function getAffectedLocalDates(startAtUtc, endAtUtc, timezone) {
  const startMs = startAtUtc.getTime();
  const endMs = endAtUtc.getTime();
  if (endMs <= startMs) {
    return [DateTime.fromMillis(startMs, { zone: timezone }).toISODate()];
  }

  // Half-open [start, end): subtract 1ms so ending exactly at 00:00 does not lock the next day
  const startDay = DateTime.fromMillis(startMs, { zone: timezone }).startOf('day');
  const inclusiveEndDay = DateTime.fromMillis(endMs - 1, {
    zone: timezone
  }).startOf('day');

  const dates = [];
  let cursor = startDay;
  while (cursor <= inclusiveEndDay) {
    dates.push(cursor.toISODate());
    cursor = cursor.plus({ days: 1 });
  }

  return dates;
}

export function formatLocalTime(utcDate, timezone) {
  return DateTime.fromJSDate(utcDate, { zone: timezone }).toFormat('HH:mm');
}

export function formatLocalDate(utcDate, timezone) {
  return DateTime.fromJSDate(utcDate, { zone: timezone }).toISODate();
}
