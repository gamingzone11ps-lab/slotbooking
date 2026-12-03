import { describe, it, expect } from 'vitest';
import { calculateBookingPrice } from '../../src/services/pricingService.js';

const SETTINGS = {
  pricing: {
    GTA6: { basePricePerHour: 150, additionalPersonPricePerHour: 30 },
    MULTI_GAME: { basePricePerHour: 160, additionalPersonPricePerHour: 60 }
  }
};

describe('pricingService', () => {
  it('calculates GTA 6 pricing for 1 to 4 members (1 hour)', () => {
    const expected = [150, 180, 210, 240];
    expected.forEach((amount, idx) => {
      const snapshot = calculateBookingPrice({
        resourceCode: 'GTA6',
        memberCount: idx + 1,
        durationMinutes: 60,
        settings: SETTINGS
      });
      expect(snapshot.totalAmount).toBe(amount);
      expect(snapshot.currency).toBe('INR');
    });
  });

  it('calculates Multi-Game PS pricing for 1 to 4 members (1 hour)', () => {
    const expected = [160, 220, 280, 340];
    expected.forEach((amount, idx) => {
      const snapshot = calculateBookingPrice({
        resourceCode: 'MULTI_GAME',
        memberCount: idx + 1,
        durationMinutes: 60,
        settings: SETTINGS
      });
      expect(snapshot.totalAmount).toBe(amount);
    });
  });

  it('scales pricing linearly for multi-hour consecutive bookings', () => {
    const twoHoursGta = calculateBookingPrice({
      resourceCode: 'GTA6',
      memberCount: 3,
      durationMinutes: 120,
      settings: SETTINGS
    });
    expect(twoHoursGta.totalAmount).toBe(420);

    const threeHoursMulti = calculateBookingPrice({
      resourceCode: 'MULTI_GAME',
      memberCount: 4,
      durationMinutes: 180,
      settings: SETTINGS
    });
    expect(threeHoursMulti.totalAmount).toBe(1020);
  });

  it('rejects unknown resources and invalid counts/durations', () => {
    expect(() =>
      calculateBookingPrice({
        resourceCode: 'UNKNOWN',
        memberCount: 1,
        durationMinutes: 60,
        settings: SETTINGS
      })
    ).toThrow(/Pricing configuration not found/);

    expect(() =>
      calculateBookingPrice({
        resourceCode: 'GTA6',
        memberCount: 0,
        durationMinutes: 60,
        settings: SETTINGS
      })
    ).toThrow(/Member count/);
  });
});
