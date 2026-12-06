/**
 * Custom Emoji Routes
 *
 * Public API endpoints for custom emojis.
 * List endpoints are public, management endpoints require admin.
 *
 * Sub-routers are mounted in their original registration order so route
 * matching (e.g. `/remote` before `/:id`) is unchanged.
 *
 * @module routes/emojis
 */

import { Hono } from "hono";
import { optionalAuth } from "../../middleware/auth.js";
import readRoutes from "./read.js";
import manageRoutes from "./manage.js";
import importRoutes from "./import.js";

const app = new Hono();

// Apply optional authentication to all routes
// This allows public endpoints to work without auth,
// while authenticated endpoints can access c.get("user")
app.use("*", optionalAuth());

app.route("/", readRoutes);
app.route("/", manageRoutes);
app.route("/", importRoutes);

export default app;
