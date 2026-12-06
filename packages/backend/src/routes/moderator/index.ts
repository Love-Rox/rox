/**
 * Moderator API Routes
 *
 * Provides moderation endpoints for managing reports, users, and notes.
 * All endpoints require moderator authentication (moderator role or admin).
 *
 * Each concern lives in its own sub-router under `routes/moderator/`; they are
 * mounted here in their original registration order so route matching is unchanged.
 *
 * @module routes/moderator
 */

import { Hono } from "hono";
import { requireModeratorRole } from "../../middleware/auth.js";
import reportsRoutes from "./reports.js";
import notesRoutes from "./notes.js";
import usersRoutes from "./users.js";
import warningsRoutes from "./warnings.js";
import auditLogsRoutes from "./audit-logs.js";
import instanceBlocksRoutes from "./instance-blocks.js";
import statsRoutes from "./stats.js";

const app = new Hono();

// All moderator routes require moderator authentication
app.use("/*", requireModeratorRole());

app.route("/", reportsRoutes);
app.route("/", notesRoutes);
app.route("/", usersRoutes);
app.route("/", warningsRoutes);
app.route("/", auditLogsRoutes);
app.route("/", instanceBlocksRoutes);
app.route("/", statsRoutes);

export default app;
