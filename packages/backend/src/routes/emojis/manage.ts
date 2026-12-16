/**
 * Custom Emoji Management Routes
 *
 * Endpoints for uploading, creating, updating and deleting local emojis,
 * individually or in bulk. Requires custom emoji management permission.
 *
 * @module routes/emojis/manage
 */

import { Hono } from "hono";
import type { Context } from "hono";
import { generateId } from "shared";
import type { ICustomEmojiRepository } from "../../interfaces/repositories/ICustomEmojiRepository.js";
import type { IFileStorage } from "../../interfaces/IFileStorage.js";
import { ALLOWED_MIME_TYPES, MAX_EMOJI_SIZE, requireEmojiManager } from "./shared.js";

const app = new Hono();

/**
 * Upload Emoji File (Admin)
 *
 * POST /api/emojis/upload
 *
 * Uploads an emoji image file to the dedicated emojis directory.
 * Returns the URL of the uploaded file for use with /create endpoint.
 * Files are NOT associated with any user - they are instance-owned resources.
 *
 * Requires admin role.
 * Accepts multipart/form-data with 'file' field.
 */
app.post("/upload", async (c: Context) => {
  const denied = await requireEmojiManager(c);
  if (denied) {
    return denied;
  }

  const fileStorage = c.get("fileStorage") as IFileStorage;

  // Parse multipart form data
  const body = await c.req.parseBody();
  const file = body.file as File;

  if (!file) {
    return c.json({ error: "No file provided" }, 400);
  }

  // Validate file type
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return c.json(
      {
        error: `Invalid file type. Allowed types: ${ALLOWED_MIME_TYPES.join(", ")}`,
      },
      400,
    );
  }

  // Validate file size
  if (file.size > MAX_EMOJI_SIZE) {
    return c.json(
      {
        error: `File too large. Maximum size: ${MAX_EMOJI_SIZE / 1024}KB`,
      },
      400,
    );
  }

  // Convert file to buffer
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Save to dedicated emojis directory (not user-specific)
  const filePath = await fileStorage.saveEmoji(buffer, {
    name: file.name,
    type: file.type,
    size: file.size,
  });

  // Get public URL
  const url = fileStorage.getUrl(filePath);

  return c.json(
    {
      url,
      filePath,
      type: file.type,
      size: file.size,
    },
    201,
  );
});

/**
 * Create New Emoji (Admin)
 *
 * POST /api/emojis/create
 *
 * Requires admin role.
 */
app.post("/create", async (c: Context) => {
  const denied = await requireEmojiManager(c);
  if (denied) {
    return denied;
  }

  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;

  const body = await c.req.json<{
    name: string;
    url: string;
    category?: string;
    aliases?: string[];
    license?: string;
    isSensitive?: boolean;
    localOnly?: boolean;
  }>();

  // Validate required fields
  if (!body.name || !body.url) {
    return c.json({ error: "Name and URL are required" }, 400);
  }

  // Validate name format (alphanumeric and underscores only)
  if (!/^[a-zA-Z0-9_-]+$/.test(body.name)) {
    return c.json(
      { error: "Emoji name must contain only letters, numbers, underscores, and hyphens" },
      400,
    );
  }

  // Check if name already exists
  const exists = await customEmojiRepository.exists(body.name, null);
  if (exists) {
    return c.json({ error: "Emoji with this name already exists" }, 409);
  }

  const emoji = await customEmojiRepository.create({
    id: generateId(),
    name: body.name.toLowerCase(),
    host: null, // Local emoji
    url: body.url,
    publicUrl: body.url,
    category: body.category || null,
    aliases: body.aliases || [],
    license: body.license || null,
    isSensitive: body.isSensitive || false,
    localOnly: body.localOnly || false,
  });

  return c.json(
    {
      id: emoji.id,
      name: emoji.name,
      category: emoji.category,
      aliases: emoji.aliases,
      url: emoji.publicUrl || emoji.url,
      isSensitive: emoji.isSensitive,
    },
    201,
  );
});

/**
 * Update Emoji (Admin)
 *
 * PATCH /api/emojis/:id
 */
app.patch("/:id", async (c: Context) => {
  const denied = await requireEmojiManager(c);
  if (denied) {
    return denied;
  }

  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;
  const id = c.req.param("id")!;

  const body = await c.req.json<{
    name?: string;
    category?: string;
    aliases?: string[];
    license?: string;
    isSensitive?: boolean;
    localOnly?: boolean;
  }>();

  // Validate name format if provided
  if (body.name && !/^[a-zA-Z0-9_-]+$/.test(body.name)) {
    return c.json(
      { error: "Emoji name must contain only letters, numbers, underscores, and hyphens" },
      400,
    );
  }

  const emoji = await customEmojiRepository.update(id, {
    name: body.name?.toLowerCase(),
    category: body.category,
    aliases: body.aliases,
    license: body.license,
    isSensitive: body.isSensitive,
    localOnly: body.localOnly,
  });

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
  });
});

/**
 * Delete Emoji (Admin)
 *
 * DELETE /api/emojis/:id
 */
app.delete("/:id", async (c: Context) => {
  const denied = await requireEmojiManager(c);
  if (denied) {
    return denied;
  }

  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;
  const id = c.req.param("id")!;

  const deleted = await customEmojiRepository.delete(id);

  if (!deleted) {
    return c.json({ error: "Emoji not found" }, 404);
  }

  return c.json({ success: true });
});

/**
 * Bulk Delete Emojis (Admin)
 *
 * POST /api/emojis/bulk-delete
 *
 * Body:
 * - ids: Array of emoji IDs to delete
 */
app.post("/bulk-delete", async (c: Context) => {
  const denied = await requireEmojiManager(c);
  if (denied) {
    return denied;
  }

  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;

  const body = await c.req.json<{
    ids: string[];
  }>();

  if (!body.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
    return c.json({ error: "At least one emoji ID is required" }, 400);
  }

  // Limit to 1000 emojis per request to prevent timeout
  if (body.ids.length > 1000) {
    return c.json({ error: "Cannot delete more than 1000 emojis at once" }, 400);
  }

  const results: {
    deleted: string[];
    notFound: string[];
  } = {
    deleted: [],
    notFound: [],
  };

  for (const id of body.ids) {
    const deleted = await customEmojiRepository.delete(id);
    if (deleted) {
      results.deleted.push(id);
    } else {
      results.notFound.push(id);
    }
  }

  return c.json({
    success: results.deleted.length,
    notFound: results.notFound.length,
    details: results,
  });
});

/**
 * Bulk Update Emojis (Admin)
 *
 * POST /api/emojis/bulk-update
 *
 * Body:
 * - ids: Array of emoji IDs to update
 * - category: Category to set (optional)
 * - isSensitive: Sensitive flag to set (optional)
 */
app.post("/bulk-update", async (c: Context) => {
  const denied = await requireEmojiManager(c);
  if (denied) {
    return denied;
  }

  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;

  const body = await c.req.json<{
    ids: string[];
    category?: string;
    isSensitive?: boolean;
  }>();

  if (!body.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
    return c.json({ error: "At least one emoji ID is required" }, 400);
  }

  // Limit to 1000 emojis per request to prevent timeout
  if (body.ids.length > 1000) {
    return c.json({ error: "Cannot update more than 1000 emojis at once" }, 400);
  }

  // Must have at least one field to update
  if (body.category === undefined && body.isSensitive === undefined) {
    return c.json(
      { error: "At least one field to update is required (category or isSensitive)" },
      400,
    );
  }

  const results: {
    updated: string[];
    notFound: string[];
  } = {
    updated: [],
    notFound: [],
  };

  for (const id of body.ids) {
    const emoji = await customEmojiRepository.update(id, {
      category: body.category,
      isSensitive: body.isSensitive,
    });
    if (emoji) {
      results.updated.push(id);
    } else {
      results.notFound.push(id);
    }
  }

  return c.json({
    success: results.updated.length,
    notFound: results.notFound.length,
    details: results,
  });
});

// === Remote Emoji Management (Admin) ===

export default app;
