import { AdminAuditLog } from '../models/AdminAuditLog.js';

export function sanitizeBookingForAudit(booking) {
  if (!booking) return null;
  return {
    bookingReference: booking.bookingReference,
    resourceCode: booking.resourceCode,
    startAt:
      booking.startAt instanceof Date
        ? booking.startAt.toISOString()
        : booking.startAt,
    endAt:
      booking.endAt instanceof Date ? booking.endAt.toISOString() : booking.endAt,
    durationMinutes: booking.durationMinutes,
    memberCount: booking.memberCount,
    selectedGame: booking.selectedGame ?? null,
    status: booking.status,
    source: booking.source,
    totalAmount: booking.pricingSnapshot?.totalAmount ?? null
  };
}

export async function recordAuditLog({
  adminUser,
  action,
  entityType,
  entityId,
  before = null,
  after = null,
  reason = '',
  requestId = '',
  session = null
}) {
  const payload = [
    {
      adminUserId: adminUser._id,
      adminUsername: adminUser.username,
      action,
      entityType,
      entityId: String(entityId),
      before,
      after,
      reason: (reason || '').trim(),
      requestId: requestId || ''
    }
  ];

  const options = session ? { session } : {};
  const [created] = await AdminAuditLog.create(payload, options);
  return created;
}

export async function listAuditLogs({ page = 1, limit = 25, action } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));

  const filter = {};
  if (action) {
    filter.action = String(action).trim().toUpperCase();
  }

  const [logs, total] = await Promise.all([
    AdminAuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    AdminAuditLog.countDocuments(filter)
  ]);

  return {
    logs: logs.map((log) => ({
      id: log._id.toString(),
      adminUsername: log.adminUsername,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      before: log.before,
      after: log.after,
      reason: log.reason,
      requestId: log.requestId,
      createdAt: log.createdAt
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit))
    }
  };
}
