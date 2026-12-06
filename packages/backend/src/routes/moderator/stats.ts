/**
 * Moderator Statistics Routes
 *
 * Moderator endpoints for moderation statistics.
 * Mounted by the moderator router, which applies moderator authentication.
 *
 * @module routes/moderator/stats
 */

import { Hono } from "hono";

const app = new Hono();

// ============================================================================
// Statistics Endpoint
// ============================================================================

/**
 * Get Moderation Statistics
 *
 * GET /api/mod/stats
 *
 * Returns moderation statistics.
 */
app.get("/stats", async (c) => {
  const userReportRepository = c.get("userReportRepository");
  const moderationAuditLogRepository = c.get("moderationAuditLogRepository");
  const userRepository = c.get("userRepository");
  const instanceBlockRepository = c.get("instanceBlockRepository");

  const [
    pendingReports,
    totalReports,
    resolvedReports,
    rejectedReports,
    totalAuditLogs,
    suspendedUsers,
    blockedInstances,
  ] = await Promise.all([
    userReportRepository.count({ status: "pending" }),
    userReportRepository.count({}),
    userReportRepository.count({ status: "resolved" }),
    userReportRepository.count({ status: "rejected" }),
    moderationAuditLogRepository.count({}),
    userRepository.count(false).then(async () => {
      // Count suspended users - this is a workaround since we don't have a direct filter
      const users = await userRepository.findAll({ isSuspended: true, limit: 10000 });
      return users.length;
    }),
    instanceBlockRepository.count(),
  ]);

  return c.json({
    reports: {
      pending: pendingReports,
      resolved: resolvedReports,
      rejected: rejectedReports,
      total: totalReports,
    },
    auditLogs: {
      total: totalAuditLogs,
    },
    users: {
      suspended: suspendedUsers,
    },
    instances: {
      blocked: blockedInstances,
    },
  });
});

export default app;
