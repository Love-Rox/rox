/**
 * Admin User Management Routes
 *
 * Admin endpoints for user listing, inspection, admin/suspension toggles and deletion.
 * Mounted by the admin router, which applies admin authentication.
 *
 * @module routes/admin/users
 */

import { Hono } from "hono";
import { sanitizeUser, parsePagination, errorResponse } from "../../lib/routeUtils.js";

const app = new Hono();

// ============================================================================
// User Management Endpoints
// ============================================================================

/**
 * List Users
 *
 * GET /api/admin/users
 *
 * Returns a paginated list of users with optional filters.
 *
 * Query Parameters:
 * - limit: Maximum number of users (default: 100, max: 1000)
 * - offset: Number of users to skip (default: 0)
 * - localOnly: Filter to local users only (default: false)
 * - remoteOnly: Filter to remote users only (default: false)
 * - isAdmin: Filter by admin status (optional)
 * - isSuspended: Filter by suspended status (optional)
 *
 * Response (200):
 * ```json
 * {
 *   "users": [...],
 *   "total": 150
 * }
 * ```
 */
app.get("/users", async (c) => {
  const userRepository = c.get("userRepository");

  const { limit, offset } = parsePagination(c);
  const localOnly = c.req.query("localOnly") === "true";
  const remoteOnly = c.req.query("remoteOnly") === "true";
  const isAdmin =
    c.req.query("isAdmin") !== undefined ? c.req.query("isAdmin") === "true" : undefined;
  const isSuspended =
    c.req.query("isSuspended") !== undefined ? c.req.query("isSuspended") === "true" : undefined;

  const users = await userRepository.findAll({
    limit,
    offset,
    localOnly,
    remoteOnly,
    isAdmin,
    isSuspended,
  });

  // Count based on filter
  const total = localOnly
    ? await userRepository.count(true)
    : remoteOnly
      ? await userRepository.countRemote()
      : await userRepository.count();

  // Remove sensitive data
  const sanitizedUsers = users.map((user: any) => sanitizeUser(user));

  return c.json({ users: sanitizedUsers, total });
});

/**
 * Get User Details
 *
 * GET /api/admin/users/:id
 *
 * Returns detailed information about a specific user including admin fields.
 */
app.get("/users/:id", async (c) => {
  const userRepository = c.get("userRepository");
  const userId = c.req.param("id");

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  // Remove password hash but keep other admin-relevant info
  return c.json(sanitizeUser(user));
});

/**
 * Refresh Remote User
 *
 * POST /api/admin/users/:id/refresh
 *
 * Forces a refresh of remote user information from their origin server.
 * Only works for remote users (users with a host).
 *
 * Response (200):
 * ```json
 * {
 *   "success": true,
 *   "message": "User refreshed successfully",
 *   "user": { ... }
 * }
 * ```
 *
 * Errors:
 * - 400: Cannot refresh local users
 * - 404: User not found
 * - 502: Failed to fetch from remote server
 */
app.post("/users/:id/refresh", async (c) => {
  const userRepository = c.get("userRepository");
  const remoteActorService = c.get("remoteActorService");
  const userId = c.req.param("id");

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  // Only remote users can be refreshed
  if (user.host === null) {
    return errorResponse(c, "Cannot refresh local users", 400);
  }

  if (!user.uri) {
    return errorResponse(c, "User has no ActivityPub URI", 400);
  }

  try {
    // Force refresh the actor from remote server
    const refreshedUser = await remoteActorService.resolveActor(user.uri, true);

    return c.json({
      success: true,
      message: "User refreshed successfully",
      user: sanitizeUser(refreshedUser),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to refresh user";
    return errorResponse(c, message, 500);
  }
});

/**
 * Update User Admin Status
 *
 * POST /api/admin/users/:id/admin
 *
 * Grants or revokes admin privileges for a user.
 *
 * Request Body:
 * ```json
 * {
 *   "isAdmin": true
 * }
 * ```
 */
app.post("/users/:id/admin", async (c) => {
  const userRepository = c.get("userRepository");
  const currentAdmin = c.get("user");
  const userId = c.req.param("id");

  // Prevent self-demotion
  if (userId === currentAdmin?.id) {
    return errorResponse(c, "Cannot change your own admin status");
  }

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  // Cannot modify remote users
  if (user.host !== null) {
    return errorResponse(c, "Cannot modify remote user admin status");
  }

  const body = await c.req.json<{ isAdmin?: boolean }>();
  if (typeof body.isAdmin !== "boolean") {
    return errorResponse(c, "isAdmin must be a boolean");
  }

  const updatedUser = await userRepository.update(userId, { isAdmin: body.isAdmin });

  return c.json(sanitizeUser(updatedUser));
});

/**
 * Suspend User
 *
 * POST /api/admin/users/:id/suspend
 *
 * Suspends a user, preventing them from logging in or performing actions.
 *
 * Request Body:
 * ```json
 * {
 *   "isSuspended": true
 * }
 * ```
 */
app.post("/users/:id/suspend", async (c) => {
  const userRepository = c.get("userRepository");
  const currentAdmin = c.get("user");
  const userId = c.req.param("id");

  // Prevent self-suspension
  if (userId === currentAdmin?.id) {
    return errorResponse(c, "Cannot suspend yourself");
  }

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  // Cannot suspend other admins
  if (user.isAdmin) {
    return errorResponse(c, "Cannot suspend an admin user. Remove admin status first.");
  }

  const body = await c.req.json<{ isSuspended?: boolean }>();
  if (typeof body.isSuspended !== "boolean") {
    return errorResponse(c, "isSuspended must be a boolean");
  }

  const updatedUser = await userRepository.update(userId, { isSuspended: body.isSuspended });

  return c.json(sanitizeUser(updatedUser));
});

/**
 * Delete User
 *
 * DELETE /api/admin/users/:id
 *
 * Soft deletes a user account with ActivityPub compliance:
 * - For local users: marks as deleted, sends Delete activity to followers
 * - For remote users: marks as deleted (for incoming Delete activities)
 *
 * Query Parameters:
 * - deleteNotes: If "true", also deletes all user's notes (local users only)
 *
 * This is a soft delete - the user record remains but is marked as deleted.
 * Deleted actors will return HTTP 410 Gone on their ActivityPub endpoints.
 */
app.delete("/users/:id", async (c) => {
  const userDeletionService = c.get("userDeletionService");
  const currentAdmin = c.get("user");
  const userId = c.req.param("id");
  const deleteNotes = c.req.query("deleteNotes") === "true";

  // Prevent self-deletion
  if (userId === currentAdmin?.id) {
    return errorResponse(c, "Cannot delete yourself");
  }

  const result = await userDeletionService.deleteLocalUser(userId, {
    deleteNotes,
    deletedBy: currentAdmin?.id,
  });

  if (!result.success) {
    // Determine appropriate HTTP status
    if (result.message === "User not found") {
      return errorResponse(c, result.message, 404);
    }
    if (result.isRemoteUser) {
      return errorResponse(c, result.message);
    }
    return errorResponse(c, result.message);
  }

  return c.json({
    success: true,
    message: result.message,
    deletedUserId: result.deletedUserId,
    activitiesSent: result.activitiesSent,
  });
});

export default app;
