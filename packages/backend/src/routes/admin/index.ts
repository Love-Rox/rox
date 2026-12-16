/**
 * Admin API Routes
 *
 * Provides administrative endpoints for managing users, instances, roles,
 * settings, storage, assets and more. All endpoints require admin authentication.
 *
 * Each concern lives in its own sub-router under `routes/admin/`; they are
 * mounted here in their original registration order so route matching is unchanged.
 *
 * @module routes/admin
 */

import { Hono } from "hono";
import { requireAdmin } from "../../middleware/auth.js";
import usersRoutes from "./users.js";
import instanceBlocksRoutes from "./instance-blocks.js";
import remoteInstancesRoutes from "./remote-instances.js";
import invitationsRoutes from "./invitations.js";
import reportsRoutes from "./reports.js";
import rolesRoutes from "./roles.js";
import settingsRoutes from "./settings.js";
import statsRoutes from "./stats.js";
import storageRoutes from "./storage.js";
import assetsRoutes from "./assets.js";
import queueRoutes from "./queue.js";
import goneUsersRoutes from "./gone-users.js";
import blockedUsernamesRoutes from "./blocked-usernames.js";
import systemFollowsRoutes from "./system-follows.js";

const app = new Hono();

// All admin routes require admin authentication
app.use("/*", requireAdmin());

app.route("/", usersRoutes);
app.route("/", instanceBlocksRoutes);
app.route("/", remoteInstancesRoutes);
app.route("/", invitationsRoutes);
app.route("/", reportsRoutes);
app.route("/", rolesRoutes);
app.route("/", settingsRoutes);
app.route("/", statsRoutes);
app.route("/", storageRoutes);
app.route("/", assetsRoutes);
app.route("/", queueRoutes);
app.route("/", goneUsersRoutes);
app.route("/", blockedUsernamesRoutes);
app.route("/", systemFollowsRoutes);

export default app;
