/**
 * Moderator Audit Log Routes
 *
 * Moderator endpoints for moderation audit log access.
 * Mounted by the moderator router, which applies moderator authentication.
 *
 * @module routes/moderator/audit-logs
 */

import { Hono } from "hono";
import { parsePagination, errorResponse } from "../../lib/routeUtils.js";

const app = new Hono();

// ============================================================================
// Audit Log Endpoints
// ============================================================================

/**
 * List Audit Logs
 *
 * GET /api/mod/audit-logs
 *
 * Returns a paginated list of moderation audit logs.
 *
 * Query Parameters:
 * - moderatorId: Filter by moderator
 * - action: Filter by action type
 * - targetType: Filter by target type
 * - limit: Maximum number of logs (default: 100)
 * - offset: Number of logs to skip (default: 0)
 */
app.get("/audit-logs", async (c) => {
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");

  const { limit, offset } = parsePagination(c);
  const moderatorId = c.req.query("moderatorId");
  const action = c.req.query("action") as any;
  const targetType = c.req.query("targetType") as any;

  const logs = await moderationAuditLogRepository.findAll({
    moderatorId,
    action,
    targetType,
    limit,
    offset,
  });
  const total = await moderationAuditLogRepository.count({
    moderatorId,
    action,
    targetType,
  });

  return c.json({ logs, total });
});

/**
 * Get Audit Log Details
 *
 * GET /api/mod/audit-logs/:id
 *
 * Returns detailed information about a specific audit log entry.
 */
app.get("/audit-logs/:id", async (c) => {
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");
  const userRepository = c.get("userRepository");
  const id = c.req.param("id");

  const log = await moderationAuditLogRepository.findById(id);
  if (!log) {
    return errorResponse(c, "Audit log not found", 404);
  }

  // Fetch moderator details
  const moderator = await userRepository.findById(log.moderatorId);

  return c.json({
    ...log,
    moderator: moderator ? { id: moderator.id, username: moderator.username } : null,
  });
});

export default app;
