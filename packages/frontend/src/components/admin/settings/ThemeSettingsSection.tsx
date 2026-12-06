/**
 * Theme Settings Section Component
 *
 * Primary color, default color mode, external theme color, and preview.
 *
 * @module components/admin/settings/ThemeSettingsSection
 */

import { Trans } from "@lingui/react/macro";
import { Button } from "../../ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/Card";
import { Spinner } from "../../ui/Spinner";
import type { AdminSettings } from "./types";

/**
 * Color presets for quick selection
 */
const COLOR_PRESETS = [
  { name: "Blue", color: "#3b82f6" },
  { name: "Purple", color: "#8b5cf6" },
  { name: "Pink", color: "#ec4899" },
  { name: "Red", color: "#ef4444" },
  { name: "Orange", color: "#f97316" },
  { name: "Green", color: "#22c55e" },
  { name: "Teal", color: "#14b8a6" },
  { name: "Cyan", color: "#06b6d4" },
];

/**
 * Props for the ThemeSettingsSection component.
 */
export interface ThemeSettingsSectionProps {
  /** Current settings being edited */
  settings: AdminSettings;
  /** Replaces the settings being edited */
  setSettings: (settings: AdminSettings) => void;
  /** Whether a save request is in progress */
  isSaving: boolean;
  /** Saves this section */
  onSave: () => void;
}

/**
 * Theme Settings Section section of the admin settings page.
 */
export function ThemeSettingsSection({
  settings,
  setSettings,
  isSaving,
  onSave,
}: ThemeSettingsSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Trans>Theme Settings</Trans>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-(--text-primary) mb-1">
            <Trans>Primary Color</Trans>
          </label>
          <p className="text-sm text-(--text-muted) mb-3">
            <Trans>
              This color represents your server's brand identity. It will be used for buttons,
              links, and UI accents across the instance, and shared with other federated servers.
            </Trans>
          </p>

          {/* Color Presets */}
          <div className="flex flex-wrap gap-2 mb-4">
            {COLOR_PRESETS.map((preset) => (
              <button
                key={preset.color}
                onClick={() =>
                  setSettings({
                    ...settings,
                    theme: { ...settings.theme, primaryColor: preset.color },
                  })
                }
                className={`w-10 h-10 rounded-lg border-2 transition-all ${
                  settings.theme.primaryColor === preset.color
                    ? "border-(--text-primary) scale-110"
                    : "border-transparent hover:scale-105"
                }`}
                style={{ backgroundColor: preset.color }}
                title={preset.name}
                disabled={isSaving}
              />
            ))}
          </div>

          {/* Custom Color Picker */}
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={settings.theme.primaryColor}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  theme: { ...settings.theme, primaryColor: e.target.value },
                })
              }
              className="w-12 h-10 rounded cursor-pointer"
              disabled={isSaving}
            />
            <input
              type="text"
              value={settings.theme.primaryColor}
              onChange={(e) => {
                const value = e.target.value;
                if (/^#[0-9a-fA-F]{0,6}$/.test(value)) {
                  setSettings({
                    ...settings,
                    theme: { ...settings.theme, primaryColor: value },
                  });
                }
              }}
              placeholder="#3b82f6"
              className="w-28 rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              disabled={isSaving}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-(--text-primary) mb-3">
            <Trans>Default Color Mode</Trans>
          </label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="darkMode"
                value="system"
                checked={settings.theme.darkMode === "system"}
                onChange={() =>
                  setSettings({
                    ...settings,
                    theme: { ...settings.theme, darkMode: "system" },
                  })
                }
                className="w-4 h-4 text-primary-600"
                disabled={isSaving}
              />
              <span className="text-(--text-primary)">
                <Trans>System</Trans>
              </span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="darkMode"
                value="light"
                checked={settings.theme.darkMode === "light"}
                onChange={() =>
                  setSettings({
                    ...settings,
                    theme: { ...settings.theme, darkMode: "light" },
                  })
                }
                className="w-4 h-4 text-primary-600"
                disabled={isSaving}
              />
              <span className="text-(--text-primary)">
                <Trans>Light</Trans>
              </span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="darkMode"
                value="dark"
                checked={settings.theme.darkMode === "dark"}
                onChange={() =>
                  setSettings({
                    ...settings,
                    theme: { ...settings.theme, darkMode: "dark" },
                  })
                }
                className="w-4 h-4 text-primary-600"
                disabled={isSaving}
              />
              <span className="text-(--text-primary)">
                <Trans>Dark</Trans>
              </span>
            </label>
          </div>
          <p className="mt-2 text-sm text-(--text-muted)">
            <Trans>Users can still override this with their own preference</Trans>
          </p>
        </div>

        {/* External Theme Color */}
        <div className="border-t border-(--border-color) pt-4">
          <label className="block text-sm font-medium text-(--text-primary) mb-1">
            <Trans>External Theme Color</Trans>
          </label>
          <p className="text-sm text-(--text-muted) mb-3">
            <Trans>
              This color is shown on external services like Misskey when displaying your instance
              info. Leave empty to use the primary color.
            </Trans>
          </p>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.theme.nodeInfoThemeColor !== null}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    theme: {
                      ...settings.theme,
                      nodeInfoThemeColor: e.target.checked ? settings.theme.primaryColor : null,
                    },
                  })
                }
                className="w-4 h-4 rounded border-(--border-color) text-primary-600 focus:ring-primary-500"
                disabled={isSaving}
              />
              <span className="text-sm text-(--text-primary)">
                <Trans>Use different color</Trans>
              </span>
            </label>
          </div>

          {settings.theme.nodeInfoThemeColor !== null && (
            <div className="flex items-center gap-3 mt-3">
              <input
                type="color"
                value={settings.theme.nodeInfoThemeColor}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    theme: { ...settings.theme, nodeInfoThemeColor: e.target.value },
                  })
                }
                className="w-12 h-10 rounded cursor-pointer"
                disabled={isSaving}
              />
              <input
                type="text"
                value={settings.theme.nodeInfoThemeColor}
                onChange={(e) => {
                  const value = e.target.value;
                  if (/^#[0-9a-fA-F]{0,6}$/.test(value)) {
                    setSettings({
                      ...settings,
                      theme: { ...settings.theme, nodeInfoThemeColor: value },
                    });
                  }
                }}
                placeholder="#ff6b6b"
                className="w-28 rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                disabled={isSaving}
              />
            </div>
          )}
        </div>

        {/* Preview */}
        <div className="border border-(--border-color) rounded-lg p-4">
          <h4 className="text-sm font-medium text-(--text-primary) mb-3">
            <Trans>Preview</Trans>
          </h4>
          <div className="flex gap-3">
            <button
              className="px-4 py-2 rounded-lg text-white font-medium"
              style={{ backgroundColor: settings.theme.primaryColor }}
            >
              <Trans>Primary Button</Trans>
            </button>
            <button
              className="px-4 py-2 rounded-lg font-medium border-2"
              style={{
                borderColor: settings.theme.primaryColor,
                color: settings.theme.primaryColor,
              }}
            >
              <Trans>Secondary</Trans>
            </button>
          </div>
        </div>

        <div className="pt-4">
          <Button variant="primary" onPress={onSave} isDisabled={isSaving}>
            {isSaving ? <Spinner size="xs" variant="white" /> : <Trans>Save Theme Settings</Trans>}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
