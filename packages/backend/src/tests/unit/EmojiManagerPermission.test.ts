/**
 * Emoji Manager Permission Unit Tests
 *
 * Tests the requireEmojiManager helper shared by the custom emoji routes:
 * unauthenticated requests get 401, users without the emoji management
 * policy (and not legacy admins) get 403, and permitted users pass.
 */

import { describe, test, expect, mock } from "bun:test";
import { Hono } from "hono";
import { requireEmojiManager } from "../../routes/emojis/shared.js";

interface ApiResponse {
  ok?: boolean;
  error?: string;
}

/**
 * Builds a test app whose context carries the given user and a role service
 * that reports the given `canManageCustomEmojis` policy.
 */
function createApp(user: { id: string; isAdmin: boolean } | null, canManageCustomEmojis: boolean) {
  const getEffectivePolicies = mock(() => Promise.resolve({ canManageCustomEmojis }));
  const app = new Hono();
  app.use("*", async (c, next) => {
    c.set("user", user as any);
    c.set("roleService", { getEffectivePolicies } as any);
    await next();
  });
  app.get("/managed", async (c) => {
    const denied = await requireEmojiManager(c);
    if (denied) {
      return denied;
    }
    return c.json({ ok: true });
  });
  return { app, getEffectivePolicies };
}

describe("requireEmojiManager", () => {
  test("returns 401 when no user is authenticated", async () => {
    const { app, getEffectivePolicies } = createApp(null, true);
    const res = await app.request("/managed");
    expect(res.status).toBe(401);
    expect(((await res.json()) as ApiResponse).error).toBe("Unauthorized");
    expect(getEffectivePolicies).not.toHaveBeenCalled();
  });

  test("returns 403 when user lacks the policy and is not an admin", async () => {
    const { app } = createApp({ id: "user-1", isAdmin: false }, false);
    const res = await app.request("/managed");
    expect(res.status).toBe(403);
    expect(((await res.json()) as ApiResponse).error).toBe("Forbidden: Admin permission required");
  });

  test("allows users whose role grants canManageCustomEmojis", async () => {
    const { app, getEffectivePolicies } = createApp({ id: "user-2", isAdmin: false }, true);
    const res = await app.request("/managed");
    expect(res.status).toBe(200);
    expect(((await res.json()) as ApiResponse).ok).toBe(true);
    expect(getEffectivePolicies).toHaveBeenCalledWith("user-2");
  });

  test("allows legacy admins even without the role policy", async () => {
    const { app } = createApp({ id: "admin-1", isAdmin: true }, false);
    const res = await app.request("/managed");
    expect(res.status).toBe(200);
  });
});
