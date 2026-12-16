/**
 * Admin User Report Routes
 *
 * Admin endpoints for user report review and note removal.
 * Mounted by the admin router, which applies admin authentication.
 *
 * @module routes/admin/reports
 */

import { Hono } from "hono";
import { parsePagination, errorResponse } from "../../lib/routeUtils.js";

const app = new Hono();

// ============================================================================
// User Report Management Endpoints
// ============================================================================

/**
 * List Reports
 *
 * GET /api/admin/reports
 *
 * Returns a paginated list of user reports.
 *
 * Query Parameters:
 * - status: Filter by status (pending, resolved, rejected)
 * - limit: Maximum number of reports (default: 100)
 * - offset: Number of reports to skip (default: 0)
 */
app.get("/reports", async (c) => {
  const userReportRepository = c.get("userReportRepository");

  const { limit, offset } = parsePagination(c);
  const status = c.req.query("status") as "pending" | "resolved" | "rejected" | undefined;

  const reports = await userReportRepository.findAll({ status, limit, offset });
  const total = await userReportRepository.count({ status });
  const pendingCount = await userReportRepository.count({ status: "pending" });

  return c.json({ reports, total, pendingCount });
});

/**
 * Get Report Details
 *
 * GET /api/admin/reports/:id
 *
 * Returns detailed information about a specific report.
 */
app.get("/reports/:id", async (c) => {
  const userReportRepository = c.get("userReportRepository");
  const userRepository = c.get("userRepository");
  const noteRepository = c.get("noteRepository");
  const id = c.req.param("id");

  const report = await userReportRepository.findById(id);
  if (!report) {
    return errorResponse(c, "Report not found", 404);
  }

  // Fetch related data
  const [reporter, targetUser, targetNote] = await Promise.all([
    userRepository.findById(report.reporterId),
    report.targetUserId ? userRepository.findById(report.targetUserId) : null,
    report.targetNoteId ? noteRepository.findById(report.targetNoteId) : null,
  ]);

  return c.json({
    ...report,
    reporter: reporter ? { id: reporter.id, username: reporter.username } : null,
    targetUser: targetUser
      ? { id: targetUser.id, username: targetUser.username, host: targetUser.host }
      : null,
    targetNote: targetNote ? { id: targetNote.id, text: targetNote.text } : null,
  });
});

/**
 * Resolve Report
 *
 * POST /api/admin/reports/:id/resolve
 *
 * Resolves or rejects a report.
 *
 * Request Body:
 * ```json
 * {
 *   "status": "resolved", // or "rejected"
 *   "resolution": "User has been warned"
 * }
 * ```
 */
app.post("/reports/:id/resolve", async (c) => {
  const userReportRepository = c.get("userReportRepository");
  const admin = c.get("user");
  const id = c.req.param("id");

  const body = await c.req.json<{ status: "resolved" | "rejected"; resolution?: string }>();

  if (!["resolved", "rejected"].includes(body.status)) {
    return errorResponse(c, 'status must be "resolved" or "rejected"');
  }

  const report = await userReportRepository.findById(id);
  if (!report) {
    return errorResponse(c, "Report not found", 404);
  }

  if (report.status !== "pending") {
    return errorResponse(c, "Report has already been processed");
  }

  const updated = await userReportRepository.resolve(
    id,
    admin!.id,
    body.resolution || "",
    body.status,
  );

  return c.json(updated);
});

/**
 * Delete Note (Moderation)
 *
 * DELETE /api/admin/notes/:id
 *
 * Deletes a note as a moderation action.
 */
app.delete("/notes/:id", async (c) => {
  const noteRepository = c.get("noteRepository");
  const id = c.req.param("id");

  const note = await noteRepository.findById(id);
  if (!note) {
    return errorResponse(c, "Note not found", 404);
  }

  await noteRepository.delete(id);

  return c.json({ success: true, message: "Note deleted" });
});

export default app;
