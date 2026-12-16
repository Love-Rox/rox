/**
 * Shared helpers for custom emoji routes.
 *
 * @module routes/emojis/shared
 */

import type { Context } from "hono";

/** Allowed emoji file types */
export const ALLOWED_MIME_TYPES = ["image/png", "image/gif", "image/webp", "image/apng"];

/** Maximum emoji file size (256KB) */
export const MAX_EMOJI_SIZE = 256 * 1024;

/**
 * Checks that the current user may manage custom emojis.
 *
 * Allows users whose effective role policies grant `canManageCustomEmojis`,
 * falling back to the legacy `isAdmin` flag.
 *
 * @param c - Hono context (expects `user` and `roleService` to be set)
 * @returns A 401/403 JSON response to return when access is denied, or `null` when allowed
 *
 * @example
 * ```ts
 * const denied = await requireEmojiManager(c);
 * if (denied) {
 *   return denied;
 * }
 * ```
 */
export async function requireEmojiManager(c: Context): Promise<Response | null> {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  // Check role-based permission with fallback to legacy isAdmin flag
  const roleService = c.get("roleService");
  const policies = await roleService.getEffectivePolicies(user.id);
  if (!policies.canManageCustomEmojis && !user.isAdmin) {
    return c.json({ error: "Forbidden: Admin permission required" }, 403);
  }

  return null;
}
