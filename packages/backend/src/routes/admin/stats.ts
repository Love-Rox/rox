/**
 * Admin Instance Statistics Routes
 *
 * Admin endpoints for instance statistics.
 * Mounted by the admin router, which applies admin authentication.
 *
 * @module routes/admin/stats
 */

import { Hono } from "hono";

const app = new Hono();

// ============================================================================
// Instance Statistics
// ============================================================================

/**
 * Get Instance Statistics
 *
 * GET /api/admin/stats
 *
 * Returns various statistics about the instance.
 */
app.get("/stats", async (c) => {
  const userRepository = c.get("userRepository");
  const noteRepository = c.get("noteRepository");
  const instanceBlockRepository = c.get("instanceBlockRepository");
  const invitationCodeRepository = c.get("invitationCodeRepository");
  const userReportRepository = c.get("userReportRepository");

  const [
    totalUsers,
    localUsers,
    totalNotes,
    blockedInstances,
    totalInvitations,
    unusedInvitations,
    pendingReports,
  ] = await Promise.all([
    userRepository.count(false),
    userRepository.count(true),
    noteRepository.count(),
    instanceBlockRepository.count(),
    invitationCodeRepository.count(),
    invitationCodeRepository.countUnused(),
    userReportRepository.count({ status: "pending" }),
  ]);

  return c.json({
    users: {
      total: totalUsers,
      local: localUsers,
      remote: totalUsers - localUsers,
    },
    notes: {
      total: totalNotes,
    },
    federation: {
      blockedInstances,
    },
    invitations: {
      total: totalInvitations,
      unused: unusedInvitations,
    },
    moderation: {
      pendingReports,
    },
  });
});

export default app;
