import { AppError, ERROR_CODES } from './AppError.js';

const INDIAN_MOBILE_10_REGEX = /^[6-9]\d{9}$/;

export function normalizeIndianPhone(input) {
  if (typeof input !== 'string') {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Please enter a valid 10-digit mobile number.'
    );
  }

  const trimmed = input.trim();
  const compact = trimmed.replace(/[\s\-().]/g, '');

  let tenDigit = '';

  if (compact.startsWith('+91')) {
    tenDigit = compact.slice(3);
  } else if (compact.length === 12 && compact.startsWith('91')) {
    tenDigit = compact.slice(2);
  } else if (compact.length === 11 && compact.startsWith('0')) {
    tenDigit = compact.slice(1);
  } else {
    tenDigit = compact;
  }

  if (!INDIAN_MOBILE_10_REGEX.test(tenDigit)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Please enter a valid 10-digit Indian mobile number.'
    );
  }

  return {
    raw: trimmed,
    tenDigit,
    normalized: `+91${tenDigit}`
  };
}
