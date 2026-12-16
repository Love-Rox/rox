/**
 * Admin Invitation Code Routes
 *
 * Admin endpoints for invitation code management.
 * Mounted by the admin router, which applies admin authentication.
 *
 * @module routes/admin/invitations
 */

import { Hono } from "hono";
import { parsePagination, errorResponse } from "../../lib/routeUtils.js";

const app = new Hono();

// ============================================================================
// Invitation Code Management Endpoints
// ============================================================================

/**
 * Generate a random invitation code
 */
const generateInvitationCode = (): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Avoid confusing characters
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

/**
 * List Invitation Codes
 *
 * GET /api/admin/invitations
 *
 * Returns a paginated list of invitation codes.
 */
app.get("/invitations", async (c) => {
  const invitationCodeRepository = c.get("invitationCodeRepository");

  const { limit, offset } = parsePagination(c);

  const codes = await invitationCodeRepository.findAll(limit, offset);
  const total = await invitationCodeRepository.count();
  const unused = await invitationCodeRepository.countUnused();

  return c.json({ codes, total, unused });
});

type CreateInvitationBody = { code?: string; expiresAt?: string; maxUses?: number };

/**
 * Create Invitation Code
 *
 * POST /api/admin/invitations
 *
 * Creates a new invitation code.
 *
 * Request Body:
 * ```json
 * {
 *   "code": "CUSTOM123", // optional, auto-generated if not provided
 *   "expiresAt": "2025-12-31T23:59:59Z", // optional
 *   "maxUses": 1 // optional, default 1
 * }
 * ```
 */
app.post("/invitations", async (c) => {
  const invitationCodeRepository = c.get("invitationCodeRepository");
  const admin = c.get("user");

  const body = await c.req.json<CreateInvitationBody>().catch((): CreateInvitationBody => ({}));

  const code = body.code?.toUpperCase() || generateInvitationCode();

  // Check if code already exists
  const existing = await invitationCodeRepository.findByCode(code);
  if (existing) {
    return errorResponse(c, "Invitation code already exists", 409);
  }

  const invitation = await invitationCodeRepository.create({
    code,
    createdById: admin!.id,
    expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
    maxUses: body.maxUses || 1,
  });

  return c.json(invitation, 201);
});

/**
 * Delete Invitation Code
 *
 * DELETE /api/admin/invitations/:id
 *
 * Deletes an invitation code.
 */
app.delete("/invitations/:id", async (c) => {
  const invitationCodeRepository = c.get("invitationCodeRepository");
  const id = c.req.param("id");

  const deleted = await invitationCodeRepository.delete(id);
  if (!deleted) {
    return errorResponse(c, "Invitation code not found", 404);
  }

  return c.json({ success: true, message: "Invitation code deleted" });
});

export default app;
