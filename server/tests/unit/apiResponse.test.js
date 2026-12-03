import { describe, it, expect } from 'vitest';
import { AppError, ERROR_CODES } from '../../src/utils/AppError.js';
import { sendSuccess, sendError } from '../../src/utils/apiResponse.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

describe('AppError and apiResponse helpers', () => {
  it('constructs operational AppError with status and code', () => {
    const err = new AppError(409, ERROR_CODES.SLOT_UNAVAILABLE, 'Slot taken');
    expect(err.statusCode).toBe(409);
    expect(err.code).toBe('SLOT_UNAVAILABLE');
    expect(err.message).toBe('Slot taken');
    expect(err.isOperational).toBe(true);
  });

  it('formats standard success and error envelopes', () => {
    const res1 = createMockRes();
    sendSuccess(res1, { ok: true }, 'Done', 201);
    expect(res1.statusCode).toBe(201);
    expect(res1.body).toEqual({
      success: true,
      data: { ok: true },
      message: 'Done'
    });

    const res2 = createMockRes();
    sendError(res2, 400, ERROR_CODES.VALIDATION_ERROR, 'Invalid input', [
      { field: 'phone', message: 'Invalid phone' }
    ]);
    expect(res2.statusCode).toBe(400);
    expect(res2.body).toEqual({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: [{ field: 'phone', message: 'Invalid phone' }]
      }
    });
  });
});
