/**
 * Custom Emoji Adoption and Import Routes
 *
 * Endpoints for adopting remote emojis as local emojis and bulk-importing
 * emojis from ZIP archives. Requires custom emoji management permission.
 *
 * @module routes/emojis/import
 */

import { Hono } from "hono";
import type { Context } from "hono";
import { generateId } from "shared";
import type { ICustomEmojiRepository } from "../../interfaces/repositories/ICustomEmojiRepository.js";
import type { IFileStorage } from "../../interfaces/IFileStorage.js";
import { logger } from "../../lib/logger.js";
import { safeFetch } from "../../lib/safeFetch.js";
import { ALLOWED_MIME_TYPES, MAX_EMOJI_SIZE, requireEmojiManager } from "./shared.js";

const app = new Hono();

/**
 * Adopt Remote Emoji as Local (Admin)
 *
 * POST /api/emojis/adopt
 *
 * Downloads a remote emoji and creates it as a local emoji.
 * The original remote emoji record is kept for reference.
 *
 * Body:
 * - id: Remote emoji ID to adopt
 * - name: Optional new name (defaults to original)
 * - category: Optional category
 * - aliases: Optional aliases
 */
app.post("/adopt", async (c: Context) => {
  const denied = await requireEmojiManager(c);
  if (denied) {
    return denied;
  }

  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;
  const fileStorage = c.get("fileStorage") as IFileStorage;

  const body = await c.req.json<{
    id: string;
    name?: string;
    category?: string;
    aliases?: string[];
  }>();

  if (!body.id) {
    return c.json({ error: "Emoji ID is required" }, 400);
  }

  // Find the remote emoji
  const remoteEmoji = await customEmojiRepository.findById(body.id);
  if (!remoteEmoji) {
    return c.json({ error: "Remote emoji not found" }, 404);
  }

  if (!remoteEmoji.host) {
    return c.json({ error: "This emoji is already a local emoji" }, 400);
  }

  // Determine new name
  const newName = (body.name || remoteEmoji.name).toLowerCase();

  // Validate name format
  if (!/^[a-zA-Z0-9_-]+$/.test(newName)) {
    return c.json(
      { error: "Emoji name must contain only letters, numbers, underscores, and hyphens" },
      400,
    );
  }

  // Check if name already exists locally
  const exists = await customEmojiRepository.exists(newName, null);
  if (exists) {
    return c.json({ error: `Local emoji with name "${newName}" already exists` }, 409);
  }

  // Download the remote emoji image
  const remoteUrl = remoteEmoji.publicUrl || remoteEmoji.url;
  let imageBuffer: Buffer;
  let contentType: string;

  try {
    const response = await safeFetch(remoteUrl, {
      headers: {
        "User-Agent": "Rox/1.0 (ActivityPub)",
      },
    });

    if (!response.ok) {
      return c.json({ error: `Failed to download emoji: ${response.status}` }, 502);
    }

    contentType = response.headers.get("content-type") || "image/png";
    const arrayBuffer = await response.arrayBuffer();
    imageBuffer = Buffer.from(arrayBuffer);

    // Validate file size
    if (imageBuffer.length > MAX_EMOJI_SIZE) {
      return c.json(
        { error: `Emoji file too large. Maximum size: ${MAX_EMOJI_SIZE / 1024}KB` },
        400,
      );
    }

    // Validate content type
    if (!ALLOWED_MIME_TYPES.includes(contentType)) {
      // Try to detect from URL extension
      const ext = remoteUrl.split(".").pop()?.toLowerCase().split("?")[0];
      const mimeFromExt: Record<string, string> = {
        png: "image/png",
        gif: "image/gif",
        webp: "image/webp",
        apng: "image/apng",
      };
      if (ext && mimeFromExt[ext]) {
        contentType = mimeFromExt[ext];
      }
    }
  } catch (error) {
    logger.error({ err: error }, "Failed to download remote emoji");
    return c.json({ error: "Failed to download remote emoji" }, 502);
  }

  // Determine file extension
  const extMap: Record<string, string> = {
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/apng": "png",
  };
  const ext = extMap[contentType] || "png";

  // Save to local storage
  const filePath = await fileStorage.saveEmoji(imageBuffer, {
    name: `${newName}.${ext}`,
    type: contentType,
    size: imageBuffer.length,
  });

  const localUrl = fileStorage.getUrl(filePath);

  // Create local emoji
  const localEmoji = await customEmojiRepository.create({
    id: generateId(),
    name: newName,
    host: null, // Local emoji
    url: localUrl,
    publicUrl: localUrl,
    category: body.category || remoteEmoji.category || null,
    aliases: body.aliases || remoteEmoji.aliases || [],
    license: remoteEmoji.license || null,
    isSensitive: remoteEmoji.isSensitive || false,
    localOnly: false,
  });

  logger.info(
    { remoteEmojiName: remoteEmoji.name, host: remoteEmoji.host, newName },
    "Adopted remote emoji as local",
  );

  return c.json(
    {
      id: localEmoji.id,
      name: localEmoji.name,
      category: localEmoji.category,
      aliases: localEmoji.aliases,
      url: localEmoji.publicUrl || localEmoji.url,
      adoptedFrom: {
        name: remoteEmoji.name,
        host: remoteEmoji.host,
      },
    },
    201,
  );
});

/**
 * Bulk Import Emojis from ZIP (Admin)
 *
 * POST /api/emojis/import
 *
 * Imports multiple emojis from a ZIP file.
 *
 * ZIP structure:
 * - meta.json (required): Array of emoji definitions
 * - *.png, *.gif, *.webp: Emoji image files
 *
 * meta.json format:
 * [
 *   {
 *     "name": "emoji_name",
 *     "file": "emoji_name.png",
 *     "category": "optional_category",
 *     "aliases": ["alias1", "alias2"],
 *     "license": "optional_license",
 *     "isSensitive": false
 *   }
 * ]
 *
 * If meta.json is not provided, emojis are created from filenames.
 */
app.post("/import", async (c: Context) => {
  const denied = await requireEmojiManager(c);
  if (denied) {
    return denied;
  }

  const customEmojiRepository = c.get("customEmojiRepository") as ICustomEmojiRepository;
  const fileStorage = c.get("fileStorage") as IFileStorage;

  // Parse multipart form data
  const body = await c.req.parseBody();
  const zipFile = body.file as File;

  if (!zipFile) {
    return c.json({ error: "No file provided" }, 400);
  }

  if (!zipFile.name.endsWith(".zip") && zipFile.type !== "application/zip") {
    return c.json({ error: "File must be a ZIP archive" }, 400);
  }

  // Maximum ZIP size: 50MB
  const MAX_ZIP_SIZE = 50 * 1024 * 1024;
  if (zipFile.size > MAX_ZIP_SIZE) {
    return c.json(
      { error: `ZIP file too large. Maximum size: ${MAX_ZIP_SIZE / 1024 / 1024}MB` },
      400,
    );
  }

  const arrayBuffer = await zipFile.arrayBuffer();

  // Import JSZip dynamically
  const JSZip = (await import("jszip")).default;
  let zip: InstanceType<typeof JSZip>;

  try {
    zip = await JSZip.loadAsync(arrayBuffer);
  } catch {
    return c.json({ error: "Invalid ZIP file" }, 400);
  }

  // Look for meta.json
  interface EmojiMeta {
    name: string;
    file: string;
    category?: string;
    aliases?: string[];
    license?: string;
    isSensitive?: boolean;
  }

  let emojiMetas: EmojiMeta[] = [];
  const metaFile = zip.file("meta.json");

  if (metaFile) {
    try {
      const metaContent = await metaFile.async("string");
      const parsed = JSON.parse(metaContent);
      if (Array.isArray(parsed)) {
        emojiMetas = parsed;
      } else if (parsed.emojis && Array.isArray(parsed.emojis)) {
        emojiMetas = parsed.emojis;
      }
    } catch {
      return c.json({ error: "Invalid meta.json format" }, 400);
    }
  } else {
    // No meta.json - create entries from image files
    const imageFiles = Object.keys(zip.files).filter((name) => {
      // Skip directories (they end with /)
      const file = zip.files[name];
      if (!file || file.dir) return false;
      // Skip macOS metadata files
      if (name.startsWith("__MACOSX/") || name.includes("/.")) return false;
      const ext = name.split(".").pop()?.toLowerCase();
      return ["png", "gif", "webp", "apng"].includes(ext || "");
    });

    logger.info({ imageFiles }, "Found image files in ZIP (no meta.json)");

    emojiMetas = imageFiles
      .map((file) => {
        // Extract filename without path and extension
        const filename = file.split("/").pop() || "";
        const name = filename.replace(/\.[^.]+$/, "");
        // Sanitize name: only alphanumeric, underscores, and hyphens
        const sanitizedName = name
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "_")
          .replace(/^[_-]+|[_-]+$/g, "")
          .replace(/[_-]+/g, (m) => m[0] || "_");
        return {
          name: sanitizedName || `emoji_${Date.now()}`,
          file,
        };
      })
      .filter((meta) => meta.name.length > 0);
  }

  if (emojiMetas.length === 0) {
    return c.json({ error: "No emoji definitions found in ZIP" }, 400);
  }

  // Process each emoji
  const results: {
    success: { name: string; id: string }[];
    failed: { name: string; error: string }[];
    skipped: { name: string; reason: string }[];
  } = {
    success: [],
    failed: [],
    skipped: [],
  };

  for (const meta of emojiMetas) {
    // Validate name
    if (!meta.name || !/^[a-zA-Z0-9_-]+$/.test(meta.name)) {
      results.failed.push({
        name: meta.name || "(unknown)",
        error: "Invalid emoji name",
      });
      continue;
    }

    const emojiName = meta.name.toLowerCase();

    // Check if already exists
    const exists = await customEmojiRepository.exists(emojiName, null);
    if (exists) {
      results.skipped.push({
        name: emojiName,
        reason: "Already exists",
      });
      continue;
    }

    // Find the image file
    const imageFile = zip.file(meta.file);
    if (!imageFile) {
      results.failed.push({
        name: emojiName,
        error: `File not found: ${meta.file}`,
      });
      continue;
    }

    try {
      const imageBuffer = Buffer.from(await imageFile.async("arraybuffer"));

      // Validate size
      if (imageBuffer.length > MAX_EMOJI_SIZE) {
        results.failed.push({
          name: emojiName,
          error: `File too large (${Math.round(imageBuffer.length / 1024)}KB)`,
        });
        continue;
      }

      // Determine content type
      const ext = meta.file.split(".").pop()?.toLowerCase();
      const mimeMap: Record<string, string> = {
        png: "image/png",
        gif: "image/gif",
        webp: "image/webp",
        apng: "image/apng",
      };
      const contentType = mimeMap[ext || ""] || "image/png";

      // Save to storage
      const filePath = await fileStorage.saveEmoji(imageBuffer, {
        name: `${emojiName}.${ext || "png"}`,
        type: contentType,
        size: imageBuffer.length,
      });

      const localUrl = fileStorage.getUrl(filePath);

      // Create emoji record
      const emoji = await customEmojiRepository.create({
        id: generateId(),
        name: emojiName,
        host: null,
        url: localUrl,
        publicUrl: localUrl,
        category: meta.category || null,
        aliases: meta.aliases || [],
        license: meta.license || null,
        isSensitive: meta.isSensitive || false,
        localOnly: false,
      });

      results.success.push({
        name: emojiName,
        id: emoji.id,
      });
    } catch (error) {
      results.failed.push({
        name: emojiName,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  logger.info(
    {
      success: results.success.length,
      skipped: results.skipped.length,
      failed: results.failed.length,
    },
    "Emoji import complete",
  );

  return c.json({
    success: results.success.length,
    skipped: results.skipped.length,
    failed: results.failed.length,
    details: results,
  });
});

export default app;
