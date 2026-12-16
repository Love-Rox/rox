/**
 * Admin Instance Block Routes
 *
 * Admin endpoints for instance (domain) block management.
 * Mounted by the admin router, which applies admin authentication.
 *
 * @module routes/admin/instance-blocks
 */

import { Hono } from "hono";
import { parsePagination, normalizeHostname, errorResponse } from "../../lib/routeUtils.js";

const app = new Hono();

// ============================================================================
// Instance Block Management Endpoints
// ============================================================================

/**
 * List Blocked Instances
 *
 * GET /api/admin/instance-blocks
 *
 * Returns a paginated list of blocked instances.
 *
 * Query Parameters:
 * - limit: Maximum number of blocks (default: 100)
 * - offset: Number of blocks to skip (default: 0)
 */
app.get("/instance-blocks", async (c) => {
  const instanceBlockRepository = c.get("instanceBlockRepository");

  const { limit, offset } = parsePagination(c);

  const blocks = await instanceBlockRepository.findAll(limit, offset);
  const total = await instanceBlockRepository.count();

  return c.json({ blocks, total });
});

/**
 * Check if Instance is Blocked
 *
 * GET /api/admin/instance-blocks/check
 *
 * Checks if a specific instance host is blocked.
 *
 * Query Parameters:
 * - host: Instance hostname to check
 */
app.get("/instance-blocks/check", async (c) => {
  const instanceBlockRepository = c.get("instanceBlockRepository");
  const host = c.req.query("host");

  if (!host) {
    return errorResponse(c, "host parameter is required");
  }

  const isBlocked = await instanceBlockRepository.isBlocked(host);
  const block = isBlocked ? await instanceBlockRepository.findByHost(host) : null;

  return c.json({ host, isBlocked, block });
});

/**
 * Block an Instance
 *
 * POST /api/admin/instance-blocks
 *
 * Adds a new instance to the block list.
 *
 * Request Body:
 * ```json
 * {
 *   "host": "spam.instance.com",
 *   "reason": "Spam and harassment"
 * }
 * ```
 */
app.post("/instance-blocks", async (c) => {
  const instanceBlockRepository = c.get("instanceBlockRepository");
  const admin = c.get("user");

  const body = await c.req.json<{ host?: string; reason?: string }>();

  if (!body.host || typeof body.host !== "string") {
    return errorResponse(c, "host is required");
  }

  // Normalize hostname (lowercase, no protocol)
  const host = normalizeHostname(body.host);

  // Check if already blocked
  const existing = await instanceBlockRepository.findByHost(host);
  if (existing) {
    return errorResponse(c, `Instance ${host} is already blocked`, 409);
  }

  const block = await instanceBlockRepository.create({
    host,
    reason: body.reason || null,
    blockedById: admin!.id,
  });

  return c.json(block, 201);
});

/**
 * Unblock an Instance
 *
 * DELETE /api/admin/instance-blocks/:host
 *
 * Removes an instance from the block list.
 */
app.delete("/instance-blocks/:host", async (c) => {
  const instanceBlockRepository = c.get("instanceBlockRepository");
  const host = c.req.param("host");

  const deleted = await instanceBlockRepository.deleteByHost(host);
  if (!deleted) {
    return errorResponse(c, `Instance ${host} is not blocked`, 404);
  }

  return c.json({ success: true, message: `Instance ${host} has been unblocked` });
});

export default app;
