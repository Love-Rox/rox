/**
 * Legal Settings Section Component
 *
 * Terms of Service, Privacy Policy, and source code URLs.
 *
 * @module components/admin/settings/LegalSettingsSection
 */

import { Trans } from "@lingui/react/macro";
import { Button } from "../../ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/Card";
import { Spinner } from "../../ui/Spinner";
import type { AdminSettings } from "./types";

/**
 * Props for the LegalSettingsSection component.
 */
export interface LegalSettingsSectionProps {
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
 * Legal Settings Section section of the admin settings page.
 */
export function LegalSettingsSection({
  settings,
  setSettings,
  isSaving,
  onSave,
}: LegalSettingsSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Trans>Legal Documents</Trans>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <p className="text-sm text-(--text-muted)">
          <Trans>
            Configure links to your Terms of Service and Privacy Policy pages. These links will be
            displayed in the site footer and during registration.
          </Trans>
        </p>

        <div>
          <label className="block text-sm font-medium text-(--text-primary) mb-2">
            <Trans>Terms of Service URL</Trans>
          </label>
          <input
            type="url"
            value={settings.instance.tosUrl || ""}
            onChange={(e) =>
              setSettings({
                ...settings,
                instance: { ...settings.instance, tosUrl: e.target.value || null },
              })
            }
            placeholder="https://example.com/terms"
            className="w-full rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) focus:outline-none focus:ring-2 focus:ring-primary-500"
            disabled={isSaving}
          />
          <p className="mt-1 text-sm text-(--text-muted)">
            <Trans>
              Enter a URL to your Terms of Service page, or leave empty to use the default template
              at /legal/terms
            </Trans>
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-(--text-primary) mb-2">
            <Trans>Privacy Policy URL</Trans>
          </label>
          <input
            type="url"
            value={settings.instance.privacyPolicyUrl || ""}
            onChange={(e) =>
              setSettings({
                ...settings,
                instance: { ...settings.instance, privacyPolicyUrl: e.target.value || null },
              })
            }
            placeholder="https://example.com/privacy"
            className="w-full rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) focus:outline-none focus:ring-2 focus:ring-primary-500"
            disabled={isSaving}
          />
          <p className="mt-1 text-sm text-(--text-muted)">
            <Trans>
              Enter a URL to your Privacy Policy page, or leave empty to use the default template at
              /legal/privacy
            </Trans>
          </p>
        </div>

        <div className="border-t border-(--border-color) pt-4 mt-4">
          <h4 className="text-sm font-medium text-(--text-primary) mb-2">
            <Trans>Source Code URL (AGPL-3.0 Compliance)</Trans>
          </h4>
          <p className="text-sm text-(--text-muted) mb-3">
            <Trans>
              Under the AGPL-3.0 license, you must provide access to the source code of this
              instance. If you have modified the code, enter the URL to your fork.
            </Trans>
          </p>
          <input
            type="url"
            value={settings.instance.sourceCodeUrl || ""}
            onChange={(e) =>
              setSettings({
                ...settings,
                instance: { ...settings.instance, sourceCodeUrl: e.target.value || null },
              })
            }
            placeholder="https://github.com/Love-Rox/rox"
            className="w-full rounded-md border border-(--border-color) bg-(--card-bg) px-3 py-2 text-(--text-primary) focus:outline-none focus:ring-2 focus:ring-primary-500"
            disabled={isSaving}
          />
          <p className="mt-1 text-sm text-(--text-muted)">
            <Trans>
              Default: https://github.com/Love-Rox/rox. Change this if you are running a modified
              version.
            </Trans>
          </p>
        </div>

        <div className="border-t border-(--border-color) pt-4 mt-4">
          <h4 className="text-sm font-medium text-(--text-primary) mb-2">
            <Trans>Default Legal Pages</Trans>
          </h4>
          <p className="text-sm text-(--text-muted) mb-3">
            <Trans>If no custom URLs are set, visitors will see the default legal pages:</Trans>
          </p>
          <div className="flex flex-wrap gap-4">
            <a
              href="/legal/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300 underline"
            >
              <Trans>View Default Terms</Trans>
            </a>
            <a
              href="/legal/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300 underline"
            >
              <Trans>View Default Privacy Policy</Trans>
            </a>
            <a
              href="/legal/licenses"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300 underline"
            >
              <Trans>View Open Source Licenses</Trans>
            </a>
          </div>
        </div>

        <div className="pt-4">
          <Button variant="primary" onPress={onSave} isDisabled={isSaving}>
            {isSaving ? <Spinner size="xs" variant="white" /> : <Trans>Save Legal Settings</Trans>}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
