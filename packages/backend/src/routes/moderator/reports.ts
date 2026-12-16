/**
 * Moderator Report Routes
 *
 * Moderator endpoints for user report review and resolution.
 * Mounted by the moderator router, which applies moderator authentication.
 *
 * @module routes/moderator/reports
 */

import { Hono } from "hono";
import { parsePagination, errorResponse } from "../../lib/routeUtils.js";

const app = new Hono();

// ============================================================================
// Report Management Endpoints
// ============================================================================

/**
 * List Reports
 *
 * GET /api/mod/reports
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
 * GET /api/mod/reports/:id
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
 * POST /api/mod/reports/:id/resolve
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
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");
  const moderator = c.get("user");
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
    moderator!.id,
    body.resolution || "",
    body.status,
  );

  // Log moderation action
  await moderationAuditLogRepository.create({
    moderatorId: moderator!.id,
    action: body.status === "resolved" ? "resolve_report" : "reject_report",
    targetType: "report",
    targetId: id,
    reason: body.resolution || undefined,
    details: {
      reportReason: report.reason,
      reportComment: report.comment,
      targetUserId: report.targetUserId,
      targetNoteId: report.targetNoteId,
    },
  });

  return c.json(updated);
});

export default app;
