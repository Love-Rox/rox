/**
 * Admin Instance Settings Routes
 *
 * Admin endpoints for instance settings (registration, metadata, theme).
 * Mounted by the admin router, which applies admin authentication.
 *
 * @module routes/admin/settings
 */

import { Hono } from "hono";
import type {
  InstanceMetadata,
  RegistrationSettings,
  ThemeSettings,
} from "../../services/InstanceSettingsService.js";

const app = new Hono();

// ============================================================================
// Instance Settings Endpoints
// ============================================================================

/**
 * Get Instance Settings
 *
 * GET /api/admin/settings
 *
 * Returns all instance settings.
 */
app.get("/settings", async (c) => {
  const instanceSettingsService = c.get("instanceSettingsService");

  const [registration, metadata, theme] = await Promise.all([
    instanceSettingsService.getRegistrationSettings(),
    instanceSettingsService.getInstanceMetadata(),
    instanceSettingsService.getThemeSettings(),
  ]);

  return c.json({
    registration,
    instance: metadata,
    theme,
  });
});

/**
 * Update Registration Settings
 *
 * PATCH /api/admin/settings/registration
 *
 * Request Body:
 * ```json
 * {
 *   "enabled": true,
 *   "inviteOnly": false,
 *   "approvalRequired": false
 * }
 * ```
 */
app.patch("/settings/registration", async (c) => {
  const instanceSettingsService = c.get("instanceSettingsService");
  const admin = c.get("user");

  const body = await c.req.json<Partial<RegistrationSettings>>();

  await instanceSettingsService.updateRegistrationSettings(
    {
      enabled: body.enabled,
      inviteOnly: body.inviteOnly,
      approvalRequired: body.approvalRequired,
    },
    admin?.id,
  );

  const settings = await instanceSettingsService.getRegistrationSettings();
  return c.json(settings);
});

/**
 * Update Instance Metadata
 *
 * PATCH /api/admin/settings/instance
 *
 * Request Body:
 * ```json
 * {
 *   "name": "My Instance",
 *   "description": "A cool ActivityPub server",
 *   "maintainerEmail": "admin@example.com"
 * }
 * ```
 */
app.patch("/settings/instance", async (c) => {
  const instanceSettingsService = c.get("instanceSettingsService");
  const admin = c.get("user");

  const body = await c.req.json<Partial<InstanceMetadata>>();

  await instanceSettingsService.updateInstanceMetadata(
    {
      name: body.name,
      description: body.description,
      maintainerEmail: body.maintainerEmail,
      iconUrl: body.iconUrl,
      bannerUrl: body.bannerUrl,
      tosUrl: body.tosUrl,
      privacyPolicyUrl: body.privacyPolicyUrl,
    },
    admin?.id,
  );

  const metadata = await instanceSettingsService.getInstanceMetadata();
  return c.json(metadata);
});

/**
 * Update Theme Settings
 *
 * PATCH /api/admin/settings/theme
 *
 * Request Body:
 * ```json
 * {
 *   "primaryColor": "#3b82f6",
 *   "darkMode": "system",
 *   "nodeInfoThemeColor": "#ff6b6b"
 * }
 * ```
 *
 * Note: nodeInfoThemeColor is used for external services (e.g., Misskey instance info).
 * Set to null to use primaryColor as fallback.
 */
app.patch("/settings/theme", async (c) => {
  const instanceSettingsService = c.get("instanceSettingsService");
  const admin = c.get("user");

  const body = await c.req.json<Partial<ThemeSettings>>();

  // Validate primaryColor is a valid hex color
  if (body.primaryColor !== undefined) {
    const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    if (!hexColorRegex.test(body.primaryColor)) {
      return c.json({ error: "primaryColor must be a valid hex color (e.g., #3b82f6)" }, 400);
    }
  }

  // Validate darkMode
  if (body.darkMode !== undefined) {
    if (!["light", "dark", "system"].includes(body.darkMode)) {
      return c.json({ error: 'darkMode must be "light", "dark", or "system"' }, 400);
    }
  }

  // Validate nodeInfoThemeColor (can be null to use primaryColor as fallback)
  if (body.nodeInfoThemeColor !== undefined && body.nodeInfoThemeColor !== null) {
    const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    if (!hexColorRegex.test(body.nodeInfoThemeColor)) {
      return c.json(
        { error: "nodeInfoThemeColor must be a valid hex color (e.g., #ff6b6b) or null" },
        400,
      );
    }
  }

  await instanceSettingsService.updateThemeSettings(
    {
      primaryColor: body.primaryColor,
      darkMode: body.darkMode,
      nodeInfoThemeColor: body.nodeInfoThemeColor,
    },
    admin?.id,
  );

  const theme = await instanceSettingsService.getThemeSettings();
  return c.json(theme);
});

export default app;
