import { sendSuccess } from '../utils/apiResponse.js';
import {
  createAdminBlock,
  getAdminCalendarForDate,
  getAdminSettingsAndResources,
  listAdminBlocks,
  removeAdminBlock,
  updateAdminResource,
  updateAdminSettings
} from '../services/adminAvailabilityService.js';
import {
  calendarQuerySchema,
  createBlockSchema,
  updateResourceSchema,
  updateSettingsSchema
} from '../validators/adminValidators.js';

export async function handleListBlocks(req, res, next) {
  try {
    const activeOnly = req.query.activeOnly !== 'false';
    const result = await listAdminBlocks({ activeOnly });
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

export async function handleCreateBlock(req, res, next) {
  try {
    const body = createBlockSchema.parse(req.body);
    const block = await createAdminBlock(body, req.adminUser, req.requestId);
    return sendSuccess(res, { block }, 'Time interval blocked.', 201);
  } catch (err) {
    return next(err);
  }
}

export async function handleRemoveBlock(req, res, next) {
  try {
    const block = await removeAdminBlock(
      req.params.id,
      req.adminUser,
      req.requestId
    );
    return sendSuccess(res, { block }, 'Block removed.');
  } catch (err) {
    return next(err);
  }
}

export async function handleGetCalendar(req, res, next) {
  try {
    const query = calendarQuerySchema.parse(req.query);
    const calendar = await getAdminCalendarForDate(query.date);
    return sendSuccess(res, calendar);
  } catch (err) {
    return next(err);
  }
}

export async function handleGetSettings(_req, res, next) {
  try {
    const payload = await getAdminSettingsAndResources();
    return sendSuccess(res, payload);
  } catch (err) {
    return next(err);
  }
}

export async function handleUpdateSettings(req, res, next) {
  try {
    const patch = updateSettingsSchema.parse(req.body);
    const result = await updateAdminSettings(
      patch,
      req.adminUser,
      req.requestId
    );
    return sendSuccess(res, result, 'Settings updated.');
  } catch (err) {
    return next(err);
  }
}

export async function handleUpdateResource(req, res, next) {
  try {
    const patch = updateResourceSchema.parse(req.body);
    const resource = await updateAdminResource(
      req.params.code,
      patch,
      req.adminUser,
      req.requestId
    );
    return sendSuccess(res, { resource }, 'Gaming system updated.');
  } catch (err) {
    return next(err);
  }
}
