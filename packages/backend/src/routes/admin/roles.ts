/**
 * Admin Role Routes
 *
 * Admin endpoints for role CRUD and role assignment.
 * Mounted by the admin router, which applies admin authentication.
 *
 * @module routes/admin/roles
 */

import { Hono } from "hono";
import { parsePagination, errorResponse } from "../../lib/routeUtils.js";
import type { UpdateRoleInput } from "../../interfaces/repositories/IRoleRepository.js";

const app = new Hono();

// ============================================================================
// Role Management Endpoints
// ============================================================================

/**
 * List Roles
 *
 * GET /api/admin/roles
 *
 * Returns all roles.
 */
app.get("/roles", async (c) => {
  const roleRepository = c.get("roleRepository");

  const { limit, offset } = parsePagination(c);

  const roles = await roleRepository.findAll(limit, offset);
  const total = await roleRepository.count();

  return c.json({ roles, total });
});

/**
 * Get Role Details
 *
 * GET /api/admin/roles/:id
 */
app.get("/roles/:id", async (c) => {
  const roleRepository = c.get("roleRepository");
  const id = c.req.param("id");

  const role = await roleRepository.findById(id);
  if (!role) {
    return errorResponse(c, "Role not found", 404);
  }

  return c.json(role);
});

/**
 * Create Role
 *
 * POST /api/admin/roles
 *
 * Request Body:
 * ```json
 * {
 *   "name": "Inviter",
 *   "description": "Can invite new users",
 *   "color": "#3498db",
 *   "policies": {
 *     "canInvite": true,
 *     "inviteLimit": 10
 *   }
 * }
 * ```
 */
app.post("/roles", async (c) => {
  const roleRepository = c.get("roleRepository");

  const body = await c.req.json<UpdateRoleInput>();

  if (!body.name || typeof body.name !== "string") {
    return errorResponse(c, "name is required");
  }

  // Check if name already exists
  const existing = await roleRepository.findByName(body.name);
  if (existing) {
    return errorResponse(c, "Role with this name already exists", 409);
  }

  const role = await roleRepository.create({
    name: body.name,
    description: body.description,
    color: body.color,
    iconUrl: body.iconUrl,
    displayOrder: body.displayOrder,
    isPublic: body.isPublic ?? false,
    isDefault: body.isDefault ?? false,
    isAdminRole: body.isAdminRole ?? false,
    isModeratorRole: body.isModeratorRole ?? false,
    policies: body.policies ?? {},
  });

  return c.json(role, 201);
});

/**
 * Update Role
 *
 * PATCH /api/admin/roles/:id
 */
app.patch("/roles/:id", async (c) => {
  const roleRepository = c.get("roleRepository");
  const id = c.req.param("id");

  const role = await roleRepository.findById(id);
  if (!role) {
    return errorResponse(c, "Role not found", 404);
  }

  const body = await c.req.json<UpdateRoleInput>();

  // Check name uniqueness if changing name
  if (body.name && body.name !== role.name) {
    const existing = await roleRepository.findByName(body.name);
    if (existing) {
      return errorResponse(c, "Role with this name already exists", 409);
    }
  }

  const updated = await roleRepository.update(id, {
    name: body.name,
    description: body.description,
    color: body.color,
    iconUrl: body.iconUrl,
    displayOrder: body.displayOrder,
    isPublic: body.isPublic,
    isDefault: body.isDefault,
    isAdminRole: body.isAdminRole,
    isModeratorRole: body.isModeratorRole,
    policies: body.policies,
  });

  return c.json(updated);
});

/**
 * Delete Role
 *
 * DELETE /api/admin/roles/:id
 */
app.delete("/roles/:id", async (c) => {
  const roleRepository = c.get("roleRepository");
  const id = c.req.param("id");

  const role = await roleRepository.findById(id);
  if (!role) {
    return errorResponse(c, "Role not found", 404);
  }

  // Don't allow deleting built-in roles
  if (role.name === "Admin" || role.name === "Moderator") {
    return errorResponse(c, "Cannot delete built-in roles");
  }

  await roleRepository.delete(id);

  return c.json({ success: true, message: `Role "${role.name}" deleted` });
});

/**
 * Assign Role to User
 *
 * POST /api/admin/roles/:roleId/assign
 *
 * Request Body:
 * ```json
 * {
 *   "userId": "user123",
 *   "expiresAt": "2025-12-31T23:59:59Z" // optional
 * }
 * ```
 */
app.post("/roles/:roleId/assign", async (c) => {
  const roleRepository = c.get("roleRepository");
  const roleService = c.get("roleService");
  const admin = c.get("user");
  const roleId = c.req.param("roleId");

  const role = await roleRepository.findById(roleId);
  if (!role) {
    return errorResponse(c, "Role not found", 404);
  }

  const body = await c.req.json<{ userId?: string; expiresAt?: string }>();
  if (!body.userId) {
    return errorResponse(c, "userId is required");
  }

  const expiresAt = body.expiresAt ? new Date(body.expiresAt) : undefined;

  await roleService.assignRole(body.userId, roleId, admin?.id, expiresAt);

  return c.json({ success: true, message: `Role "${role.name}" assigned to user` });
});

/**
 * Unassign Role from User
 *
 * POST /api/admin/roles/:roleId/unassign
 *
 * Request Body:
 * ```json
 * {
 *   "userId": "user123"
 * }
 * ```
 */
app.post("/roles/:roleId/unassign", async (c) => {
  const roleRepository = c.get("roleRepository");
  const roleService = c.get("roleService");
  const roleId = c.req.param("roleId");

  const role = await roleRepository.findById(roleId);
  if (!role) {
    return errorResponse(c, "Role not found", 404);
  }

  const body = await c.req.json<{ userId?: string }>();
  if (!body.userId) {
    return errorResponse(c, "userId is required");
  }

  const removed = await roleService.unassignRole(body.userId, roleId);
  if (!removed) {
    return errorResponse(c, "User does not have this role", 404);
  }

  return c.json({ success: true, message: `Role "${role.name}" removed from user` });
});

/**
 * Get User's Roles
 *
 * GET /api/admin/users/:userId/roles
 */
app.get("/users/:userId/roles", async (c) => {
  const userRepository = c.get("userRepository");
  const roleService = c.get("roleService");
  const userId = c.req.param("userId");

  const user = await userRepository.findById(userId);
  if (!user) {
    return errorResponse(c, "User not found", 404);
  }

  const roles = await roleService.getUserRoles(userId);
  const policies = await roleService.getEffectivePolicies(userId);

  return c.json({ roles, effectivePolicies: policies });
});

export default app;
