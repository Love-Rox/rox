/**
 * Moderator User Routes
 *
 * Moderator endpoints for user suspension and inspection.
 * Mounted by the moderator router, which applies moderator authentication.
 *
 * @module routes/moderator/users
 */

import { Hono } from "hono";
import { sanitizeUser, errorResponse } from "../../lib/routeUtils.js";

const app = new Hono();

// ============================================================================
// User Moderation Endpoints
// ============================================================================

/**
 * Suspend User
 *
 * POST /api/mod/users/:id/suspend
 *
 * Suspends a user, preventing them from logging in or performing actions.
 *
 * Request Body:
 * ```json
 * {
 *   "reason": "Repeated violations of community guidelines"
 * }
 * ```
 */
app.post("/users/:id/suspend", async (c) => {
  const userRepository = c.get("userRepository");
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");
  const moderator = c.get("user");
  const userId = c.req.param("id");

  // Prevent self-suspension
  if (userId === moderator?.id) {
    return errorResponse(c, "Cannot suspend yourself");
  }

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  // Cannot suspend admins
  if (user.isAdmin) {
    return errorResponse(c, "Cannot suspend an admin user");
  }

  // Check if already suspended
  if (user.isSuspended) {
    return errorResponse(c, "User is already suspended");
  }

  const body: { reason?: string } = await c.req.json<{ reason?: string }>().catch(() => ({}));
  const reason = body.reason as string | undefined;

  const updatedUser = await userRepository.update(userId, { isSuspended: true });

  // Log moderation action
  await moderationAuditLogRepository.create({
    moderatorId: moderator!.id,
    action: "suspend_user",
    targetType: "user",
    targetId: userId,
    reason,
    details: {
      username: user.username,
      host: user.host,
    },
  });

  return c.json(sanitizeUser(updatedUser));
});

/**
 * Unsuspend User
 *
 * POST /api/mod/users/:id/unsuspend
 *
 * Removes suspension from a user.
 *
 * Request Body (optional):
 * ```json
 * {
 *   "reason": "Suspension period completed"
 * }
 * ```
 */
app.post("/users/:id/unsuspend", async (c) => {
  const userRepository = c.get("userRepository");
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");
  const moderator = c.get("user");
  const userId = c.req.param("id");

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  // Check if actually suspended
  if (!user.isSuspended) {
    return errorResponse(c, "User is not suspended");
  }

  const body: { reason?: string } = await c.req.json<{ reason?: string }>().catch(() => ({}));
  const reason = body.reason as string | undefined;

  const updatedUser = await userRepository.update(userId, { isSuspended: false });

  // Log moderation action
  await moderationAuditLogRepository.create({
    moderatorId: moderator!.id,
    action: "unsuspend_user",
    targetType: "user",
    targetId: userId,
    reason,
    details: {
      username: user.username,
      host: user.host,
    },
  });

  return c.json(sanitizeUser(updatedUser));
});

/**
 * Get User Details for Moderation
 *
 * GET /api/mod/users/:id
 *
 * Returns user details including moderation history.
 */
app.get("/users/:id", async (c) => {
  const userRepository = c.get("userRepository");
  const userReportRepository = c.get("userReportRepository");
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");
  const userId = c.req.param("id");

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  // Get reports against this user
  const reportsAgainst = await userReportRepository.findAll({
    targetUserId: userId,
    limit: 10,
  });
  const reportsAgainstCount = await userReportRepository.count({ targetUserId: userId });

  // Get moderation history for this user
  const moderationHistory = await moderationAuditLogRepository.findByTarget("user", userId, {
    limit: 20,
  });

  const userData = sanitizeUser(user);

  // Get warnings for this user
  const userWarningRepository = c.get("userWarningRepository");
  const warnings = await userWarningRepository.findByUserId(userId, { limit: 10 });
  const warningsCount = await userWarningRepository.countByUserId(userId);

  return c.json({
    user: userData,
    reports: {
      items: reportsAgainst,
      total: reportsAgainstCount,
    },
    warnings: {
      items: warnings,
      total: warningsCount,
    },
    moderationHistory,
  });
});

export default app;
