/**
 * Instance Settings Section Component
 *
 * Instance name, description, maintainer email, and icon/banner/favicon URLs.
 *
 * @module components/admin/settings/InstanceSettingsSection
 */

import { Trans } from "@lingui/react/macro";
import { Button } from "../../ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/Card";
import { Spinner } from "../../ui/Spinner";
import type { AdminSettings } from "./types";

/**
 * Props for the InstanceSettingsSection component.
 */
export interface InstanceSettingsSectionProps {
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
 * Instance Settings Section section of the admin settings page.
 */
export function InstanceSettingsSection({
  settings,
  setSettings,
  isSaving,
  onSave,
}: InstanceSettingsSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Trans>Instance Information</Trans>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-(--text-primary) mb-2">
            <Trans>Instance Name</Trans>
          </label>
          <input
            type="text"
            value={settings.instance.name}
            onChange={(e) =>
              setSettings({
                ...settings,
                instance: { ...settings.instance, name: e.target.value },
              })
            }
            className="w-full rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) focus:outline-none focus:ring-2 focus:ring-primary-500"
            disabled={isSaving}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-(--text-primary) mb-2">
            <Trans>Description</Trans>
          </label>
          <textarea
            value={settings.instance.description}
            onChange={(e) =>
              setSettings({
                ...settings,
                instance: { ...settings.instance, description: e.target.value },
              })
            }
            rows={3}
            className="w-full rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
            disabled={isSaving}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-(--text-primary) mb-2">
            <Trans>Maintainer Email</Trans>
          </label>
          <input
            type="email"
            value={settings.instance.maintainerEmail}
            onChange={(e) =>
              setSettings({
                ...settings,
                instance: { ...settings.instance, maintainerEmail: e.target.value },
              })
            }
            className="w-full rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) focus:outline-none focus:ring-2 focus:ring-primary-500"
            disabled={isSaving}
          />
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-(--text-primary) mb-2">
              <Trans>Icon URL</Trans>
            </label>
            <input
              type="url"
              value={settings.instance.iconUrl || ""}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  instance: { ...settings.instance, iconUrl: e.target.value || null },
                })
              }
              placeholder="https://..."
              className="w-full rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) focus:outline-none focus:ring-2 focus:ring-primary-500"
              disabled={isSaving}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-(--text-primary) mb-2">
              <Trans>Banner URL</Trans>
            </label>
            <input
              type="url"
              value={settings.instance.bannerUrl || ""}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  instance: { ...settings.instance, bannerUrl: e.target.value || null },
                })
              }
              placeholder="https://..."
              className="w-full rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) focus:outline-none focus:ring-2 focus:ring-primary-500"
              disabled={isSaving}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-(--text-primary) mb-2">
            <Trans>Favicon URL</Trans>
          </label>
          <input
            type="url"
            value={settings.instance.faviconUrl || ""}
            onChange={(e) =>
              setSettings({
                ...settings,
                instance: { ...settings.instance, faviconUrl: e.target.value || null },
              })
            }
            placeholder="https://..."
            className="w-full rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) focus:outline-none focus:ring-2 focus:ring-primary-500"
            disabled={isSaving}
          />
          <p className="mt-1 text-sm text-(--text-muted)">
            <Trans>Browser tab icon (recommended: 32x32 PNG or ICO)</Trans>
          </p>
        </div>

        <div className="pt-4">
          <Button variant="primary" onPress={onSave} isDisabled={isSaving}>
            {isSaving ? (
              <Spinner size="xs" variant="white" />
            ) : (
              <Trans>Save Instance Settings</Trans>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
