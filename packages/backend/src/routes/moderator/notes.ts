/**
 * Moderator Note Routes
 *
 * Moderator endpoints for note deletion, restoration and listing deleted notes.
 * Mounted by the moderator router, which applies moderator authentication.
 *
 * @module routes/moderator/notes
 */

import { Hono } from "hono";
import { parsePagination, errorResponse } from "../../lib/routeUtils.js";

const app = new Hono();

// ============================================================================
// Note Moderation Endpoints
// ============================================================================

/**
 * Delete Note (Moderation)
 *
 * DELETE /api/mod/notes/:id
 *
 * Soft-deletes a note as a moderation action.
 * The note is hidden from public view but preserved for audit purposes.
 *
 * Request Body (optional):
 * ```json
 * {
 *   "reason": "Violation of community guidelines"
 * }
 * ```
 */
app.delete("/notes/:id", async (c) => {
  const noteRepository = c.get("noteRepository");
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");
  const moderator = c.get("user");
  const id = c.req.param("id");

  const body: { reason?: string } = await c.req.json<{ reason?: string }>().catch(() => ({}));
  const reason = body.reason as string | undefined;

  const note = await noteRepository.findById(id);
  if (!note) {
    return errorResponse(c, "Note not found", 404);
  }

  // Check if already deleted
  if (note.isDeleted) {
    return errorResponse(c, "Note is already deleted");
  }

  // Soft-delete the note
  await noteRepository.softDelete(id, moderator!.id, reason);

  // Log moderation action with original content
  await moderationAuditLogRepository.create({
    moderatorId: moderator!.id,
    action: "delete_note",
    targetType: "note",
    targetId: id,
    reason,
    details: {
      originalContent: {
        text: note.text,
        cw: note.cw,
        userId: note.userId,
        visibility: note.visibility,
        fileIds: note.fileIds,
        createdAt: note.createdAt,
      },
    },
  });

  return c.json({ success: true, message: "Note deleted" });
});

/**
 * Restore Deleted Note
 *
 * POST /api/mod/notes/:id/restore
 *
 * Restores a soft-deleted note.
 *
 * Request Body (optional):
 * ```json
 * {
 *   "reason": "False positive, content is acceptable"
 * }
 * ```
 */
app.post("/notes/:id/restore", async (c) => {
  const noteRepository = c.get("noteRepository");
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");
  const moderator = c.get("user");
  const id = c.req.param("id");

  const body: { reason?: string } = await c.req.json<{ reason?: string }>().catch(() => ({}));
  const reason = body.reason as string | undefined;

  const note = await noteRepository.findById(id);
  if (!note) {
    return errorResponse(c, "Note not found", 404);
  }

  // Check if actually deleted
  if (!note.isDeleted) {
    return errorResponse(c, "Note is not deleted");
  }

  // Restore the note
  const restored = await noteRepository.restore(id);

  // Log moderation action
  await moderationAuditLogRepository.create({
    moderatorId: moderator!.id,
    action: "restore_note",
    targetType: "note",
    targetId: id,
    reason,
    details: {
      previouslyDeletedBy: note.deletedById,
      previousDeletionReason: note.deletionReason,
    },
  });

  return c.json({ success: true, message: "Note restored", note: restored });
});

/**
 * List Deleted Notes
 *
 * GET /api/mod/notes/deleted
 *
 * Returns a paginated list of soft-deleted notes.
 *
 * Query Parameters:
 * - deletedById: Filter by moderator who deleted
 * - limit: Maximum number of notes (default: 100)
 * - offset: Number of notes to skip (default: 0)
 */
app.get("/notes/deleted", async (c) => {
  const noteRepository = c.get("noteRepository");

  const { limit, offset } = parsePagination(c);
  const deletedById = c.req.query("deletedById");

  const notes = await noteRepository.findDeletedNotes({ limit, offset, deletedById });

  return c.json({ notes, total: notes.length });
});

export default app;
