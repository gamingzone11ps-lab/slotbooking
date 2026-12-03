import { AppError, ERROR_CODES } from '../utils/AppError.js';

export function calculateBookingPrice({
  resourceCode,
  memberCount,
  durationMinutes,
  settings
}) {
  const normalizedCode = String(resourceCode || '').toUpperCase();
  const pricingConfig = settings?.pricing?.[normalizedCode];

  if (!pricingConfig) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      `Pricing configuration not found for resource ${normalizedCode}.`
    );
  }

  if (!Number.isInteger(memberCount) || memberCount < 1) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Member count must be at least 1.'
    );
  }

  if (!Number.isInteger(durationMinutes) || durationMinutes < 15) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Booking duration must be at least 15 minutes.'
    );
  }

  const basePricePerHour = Number(pricingConfig.basePricePerHour);
  const additionalPersonPricePerHour = Number(
    pricingConfig.additionalPersonPricePerHour
  );

  const hourlyRate =
    basePricePerHour + (memberCount - 1) * additionalPersonPricePerHour;
  const totalAmount = Math.round((hourlyRate * durationMinutes) / 60);

  return {
    basePricePerHour,
    additionalPersonPricePerHour,
    memberCount,
    durationMinutes,
    totalAmount,
    currency: 'INR'
  };
}
