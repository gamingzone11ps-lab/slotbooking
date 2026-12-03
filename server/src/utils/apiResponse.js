export function sendSuccess(res, data = {}, message = undefined, statusCode = 200) {
  const payload = {
    success: true,
    data
  };
  if (message !== undefined) {
    payload.message = message;
  }
  return res.status(statusCode).json(payload);
}

export function sendError(res, statusCode, code, message, details = undefined) {
  const payload = {
    success: false,
    error: {
      code,
      message
    }
  };
  if (details !== undefined) {
    payload.error.details = details;
  }
  return res.status(statusCode).json(payload);
}
