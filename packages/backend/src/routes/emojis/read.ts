/**
 * Custom Emoji Listing and Lookup Routes
 *
 * Endpoints for listing local emojis, their categories, remote emojis
 * (emoji managers only) and looking emojis up by name or ID.
 *
 * @module routes/emojis/read
 */

import { Hono } from "hono";
import type { Context } from "hono";
import type { ICustomEmojiRepository } from "../../interfaces/repositories/ICustomEmojiRepository.js";
import { requireEmojiManager } from "./shared.js";

const app = new Hono();

/**
 * List All Local Emojis
 *
 * GET /api/emojis
 *
 * Returns all local custom emojis for use in posts and reactions.
 * This is a public endpoint - no authentication required.
 *
 * Query params:
 * - category: Filter by category
 * - search: Search by name
 * - limit: Max results (default: 100)
 * - offset: Pagination offset
 */
app.get("/", async (c: Context) => {
  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;

  const category = c.req.query("category");
  const search = c.req.query("search");
  const limit = Math.min(parseInt(c.req.query("limit") || "100", 10), 1000);
  const offset = parseInt(c.req.query("offset") || "0", 10);

  // Get total count for pagination
  const total = await customEmojiRepository.count({
    host: null, // Local emojis only
    category: category || undefined,
    search: search || undefined,
    includeSensitive: false,
  });

  const emojis = await customEmojiRepository.list({
    host: null, // Local emojis only
    category: category || undefined,
    search: search || undefined,
    limit,
    offset,
    includeSensitive: false,
  });

  // Transform to API response format
  const response = emojis.map((emoji) => ({
    id: emoji.id,
    name: emoji.name,
    category: emoji.category,
    aliases: emoji.aliases,
    url: emoji.publicUrl || emoji.url,
    isSensitive: emoji.isSensitive,
  }));

  return c.json({ emojis: response, total, limit, offset });
});

/**
 * List Emoji Categories
 *
 * GET /api/emojis/categories
 *
 * Returns all available emoji categories.
 */
app.get("/categories", async (c: Context) => {
  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;

  const categories = await customEmojiRepository.listCategories();

  return c.json({ categories });
});

/**
 * List Remote Emojis (Admin)
 *
 * GET /api/emojis/remote
 *
 * Returns all remote custom emojis saved from incoming reactions.
 * These can be adopted as local emojis.
 *
 * Query params:
 * - host: Filter by remote host
 * - search: Search by name
 * - limit: Max results (default: 100)
 * - offset: Pagination offset
 *
 * NOTE: This route must be defined BEFORE /:id to avoid "remote" being matched as an ID
 */
app.get("/remote", async (c: Context) => {
  const denied = await requireEmojiManager(c);
  if (denied) {
    return denied;
  }

  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;

  const host = c.req.query("host");
  const search = c.req.query("search");
  const limit = Math.min(parseInt(c.req.query("limit") || "100", 10), 500);
  const offset = parseInt(c.req.query("offset") || "0", 10);

  // Get all remote emojis (host is NOT null)
  // We need to use list with a special query to get remote emojis
  const emojis = await customEmojiRepository.list({
    host: host || undefined, // If host specified, filter by it
    search: search || undefined,
    limit,
    offset,
    includeSensitive: true,
  });

  // Filter to only remote emojis (host is not null)
  const remoteEmojis = host ? emojis : emojis.filter((e) => e.host !== null);

  // Get unique hosts for filtering UI
  const hosts = [...new Set(remoteEmojis.map((e) => e.host).filter(Boolean))] as string[];

  const response = remoteEmojis.map((emoji) => ({
    id: emoji.id,
    name: emoji.name,
    host: emoji.host,
    url: emoji.publicUrl || emoji.url,
    category: emoji.category,
    isSensitive: emoji.isSensitive,
    createdAt: emoji.createdAt,
  }));

  return c.json({
    emojis: response,
    hosts,
    total: remoteEmojis.length,
  });
});

/**
 * Parse emoji name that may include host (name@host format)
 */
function parseEmojiNameWithHost(nameWithHost: string): { name: string; host: string | null } {
  const atIndex = nameWithHost.lastIndexOf("@");
  if (atIndex > 0) {
    return {
      name: nameWithHost.slice(0, atIndex),
      host: nameWithHost.slice(atIndex + 1),
    };
  }
  return { name: nameWithHost, host: null };
}

/**
 * Get Emojis by Names
 *
 * POST /api/emojis/lookup
 *
 * Bulk lookup emojis by name for efficient fetching.
 * Used by MFM renderer to resolve custom emoji URLs.
 *
 * Supports both formats:
 * - Simple name: "emoji_name" (searches local first, then any host)
 * - Name with host: "emoji_name@remote.host" (searches specific host)
 *
 * Body: { names: string[] }
 */
app.post("/lookup", async (c: Context) => {
  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;

  const body = await c.req.json<{ names?: string[] }>();

  if (!body.names || !Array.isArray(body.names) || body.names.length === 0) {
    return c.json({ emojis: {} });
  }

  // Limit to 100 names per request
  const names = body.names.slice(0, 100);

  // Separate names with and without host
  const simpleNames: string[] = [];
  const namesWithHost: Array<{ original: string; name: string; host: string }> = [];

  for (const n of names) {
    const parsed = parseEmojiNameWithHost(n);
    if (parsed.host) {
      namesWithHost.push({ original: n, name: parsed.name, host: parsed.host });
    } else {
      simpleNames.push(n);
    }
  }

  const response: Record<string, string> = {};

  // Handle names with specific host - lookup by name+host
  for (const { original, name, host } of namesWithHost) {
    const emoji = await customEmojiRepository.findByName(name, host);
    if (emoji) {
      response[original] = emoji.publicUrl || emoji.url;
    }
  }

  // Handle simple names (no host specified)
  if (simpleNames.length > 0) {
    // First, try to find local emojis
    const localEmojiMap = await customEmojiRepository.findManyByNames(simpleNames, null);

    for (const [name, emoji] of localEmojiMap) {
      response[name] = emoji.publicUrl || emoji.url;
    }

    // Find names not found locally and search in remote emojis (single batch query)
    const missingNames = simpleNames.filter((name) => !response[name]);

    if (missingNames.length > 0) {
      const remoteEmojiMap = await customEmojiRepository.findManyByNamesAnyHost(missingNames);
      for (const [name, emoji] of remoteEmojiMap) {
        response[name] = emoji.publicUrl || emoji.url;
      }
    }
  }

  return c.json({ emojis: response });
});

/**
 * Get Single Emoji by ID
 *
 * GET /api/emojis/:id
 */
app.get("/:id", async (c: Context) => {
  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;
  const id = c.req.param("id")!;

  const emoji = await customEmojiRepository.findById(id);

  if (!emoji) {
    return c.json({ error: "Emoji not found" }, 404);
  }

  return c.json({
    id: emoji.id,
    name: emoji.name,
    category: emoji.category,
    aliases: emoji.aliases,
    url: emoji.publicUrl || emoji.url,
    isSensitive: emoji.isSensitive,
    license: emoji.license,
  });
});

// === Admin Endpoints (require authentication and admin role) ===

export default app;
