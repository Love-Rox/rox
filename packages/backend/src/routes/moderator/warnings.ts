/**
 * Moderator Warning Routes
 *
 * Moderator endpoints for issuing, listing and removing user warnings.
 * Mounted by the moderator router, which applies moderator authentication.
 *
 * @module routes/moderator/warnings
 */

import { Hono } from "hono";
import { parsePagination, errorResponse } from "../../lib/routeUtils.js";

const app = new Hono();

// ============================================================================
// User Warning Endpoints
// ============================================================================

/**
 * Issue Warning to User
 *
 * POST /api/mod/users/:id/warn
 *
 * Issues a warning to a user.
 *
 * Request Body:
 * ```json
 * {
 *   "reason": "Violation of community guidelines",
 *   "expiresAt": "2025-12-31T23:59:59Z" // Optional
 * }
 * ```
 */
app.post("/users/:id/warn", async (c) => {
  const userRepository = c.get("userRepository");
  const userWarningRepository = c.get("userWarningRepository");
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");
  const moderator = c.get("user");
  const userId = c.req.param("id");

  // Prevent self-warning
  if (userId === moderator?.id) {
    return errorResponse(c, "Cannot warn yourself");
  }

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  // Cannot warn admins
  if (user.isAdmin) {
    return errorResponse(c, "Cannot warn an admin user");
  }

  const body = await c.req.json<{ reason?: string; expiresAt?: string }>();

  if (!body.reason || typeof body.reason !== "string" || body.reason.trim().length === 0) {
    return errorResponse(c, "reason is required");
  }

  const expiresAt = body.expiresAt ? new Date(body.expiresAt) : undefined;

  const warning = await userWarningRepository.create({
    userId,
    moderatorId: moderator!.id,
    reason: body.reason.trim(),
    expiresAt,
  });

  // Log moderation action
  await moderationAuditLogRepository.create({
    moderatorId: moderator!.id,
    action: "warn_user",
    targetType: "user",
    targetId: userId,
    reason: body.reason.trim(),
    details: {
      username: user.username,
      host: user.host,
      warningId: warning.id,
      expiresAt: expiresAt?.toISOString(),
    },
  });

  return c.json(warning, 201);
});

/**
 * List User Warnings
 *
 * GET /api/mod/users/:id/warnings
 *
 * Returns all warnings for a specific user.
 *
 * Query Parameters:
 * - limit: Maximum number of warnings (default: 100)
 * - offset: Number of warnings to skip (default: 0)
 * - includeExpired: Include expired warnings (default: false)
 */
app.get("/users/:id/warnings", async (c) => {
  const userWarningRepository = c.get("userWarningRepository");
  const userRepository = c.get("userRepository");
  const userId = c.req.param("id");

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  const { limit, offset } = parsePagination(c);
  const includeExpired = c.req.query("includeExpired") === "true";

  const warnings = await userWarningRepository.findByUserId(userId, {
    limit,
    offset,
    includeExpired,
  });
  const total = await userWarningRepository.countByUserId(userId, { includeExpired });

  return c.json({ warnings, total });
});

/**
 * List All Warnings
 *
 * GET /api/mod/warnings
 *
 * Returns a paginated list of all user warnings.
 *
 * Query Parameters:
 * - userId: Filter by user
 * - moderatorId: Filter by moderator
 * - limit: Maximum number of warnings (default: 100)
 * - offset: Number of warnings to skip (default: 0)
 * - includeExpired: Include expired warnings (default: false)
 */
app.get("/warnings", async (c) => {
  const userWarningRepository = c.get("userWarningRepository");

  const { limit, offset } = parsePagination(c);
  const userId = c.req.query("userId");
  const moderatorId = c.req.query("moderatorId");
  const includeExpired = c.req.query("includeExpired") === "true";

  const warnings = await userWarningRepository.findAll({
    userId,
    moderatorId,
    limit,
    offset,
    includeExpired,
  });
  const total = await userWarningRepository.count();

  return c.json({ warnings, total });
});

/**
 * Delete Warning
 *
 * DELETE /api/mod/warnings/:id
 *
 * Deletes a warning.
 */
app.delete("/warnings/:id", async (c) => {
  const userWarningRepository = c.get("userWarningRepository");
  const id = c.req.param("id");

  const warning = await userWarningRepository.findById(id);
  if (!warning) {
    return errorResponse(c, "Warning not found", 404);
  }

  const deleted = await userWarningRepository.delete(id);
  if (!deleted) {
    return errorResponse(c, "Failed to delete warning", 500);
  }

  return c.json({ success: true, message: "Warning deleted" });
});

export default app;
