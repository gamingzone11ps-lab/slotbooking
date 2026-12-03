import { describe, it, expect } from 'vitest';
import { normalizeIndianPhone } from '../../src/utils/phone.js';
import {
  getAffectedLocalDates,
  getDayDifferenceFromToday,
  parseLocalDateTime
} from '../../src/utils/timezone.js';

describe('phone normalization and timezone utilities', () => {
  it('normalizes valid Indian mobile formats to +91XXXXXXXXXX', () => {
    expect(normalizeIndianPhone('9876543210').normalized).toBe('+919876543210');
    expect(normalizeIndianPhone('09876543210').normalized).toBe('+919876543210');
    expect(normalizeIndianPhone('+91 93453 86055').normalized).toBe('+919345386055');
    expect(normalizeIndianPhone('91-98765-43210').normalized).toBe('+919876543210');
  });

  it('rejects invalid phone numbers', () => {
    expect(() => normalizeIndianPhone('1234567890')).toThrow();
    expect(() => normalizeIndianPhone('98765')).toThrow();
    expect(() => normalizeIndianPhone('abcdefghij')).toThrow();
  });

  it('converts Asia/Kolkata local times to UTC and rejects invalid calendar dates', () => {
    const { utcDate } = parseLocalDateTime('2026-12-05', '17:00', 'Asia/Kolkata');
    // 17:00 IST = 11:30 UTC
    expect(utcDate.toISOString()).toBe('2026-12-05T11:30:00.000Z');

    expect(() =>
      parseLocalDateTime('2026-02-30', '10:00', 'Asia/Kolkata')
    ).toThrow(/valid calendar date/);
  });

  it('handles half-open midnight boundaries in getAffectedLocalDates', () => {
    const { utcDate: start } = parseLocalDateTime(
      '2026-12-05',
      '23:00',
      'Asia/Kolkata'
    );
    const exactMidnightEnd = new Date(start.getTime() + 60 * 60_000);
    expect(
      getAffectedLocalDates(start, exactMidnightEnd, 'Asia/Kolkata')
    ).toEqual(['2026-12-05']);

    const pastMidnightEnd = new Date(start.getTime() + 120 * 60_000);
    expect(
      getAffectedLocalDates(start, pastMidnightEnd, 'Asia/Kolkata')
    ).toEqual(['2026-12-05', '2026-12-06']);
  });

  it('calculates day difference in venue timezone', () => {
    const now = new Date('2026-12-05T18:45:00.000Z'); // 2026-12-06 00:15 IST
    expect(getDayDifferenceFromToday('2026-12-06', 'Asia/Kolkata', now)).toBe(0);
    expect(getDayDifferenceFromToday('2026-12-07', 'Asia/Kolkata', now)).toBe(1);
    expect(getDayDifferenceFromToday('2026-12-05', 'Asia/Kolkata', now)).toBe(-1);
  });
});
