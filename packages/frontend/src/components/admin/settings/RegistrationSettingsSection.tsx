/**
 * Registration Settings Section Component
 *
 * Registration enabled, invite-only, and approval-required toggles.
 *
 * @module components/admin/settings/RegistrationSettingsSection
 */

import { Trans } from "@lingui/react/macro";
import { Button } from "../../ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/Card";
import { Spinner } from "../../ui/Spinner";
import type { AdminSettings } from "./types";

/**
 * Props for the RegistrationSettingsSection component.
 */
export interface RegistrationSettingsSectionProps {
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
 * Registration Settings Section section of the admin settings page.
 */
export function RegistrationSettingsSection({
  settings,
  setSettings,
  isSaving,
  onSave,
}: RegistrationSettingsSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Trans>Registration Settings</Trans>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={settings.registration.enabled}
            onChange={(e) =>
              setSettings({
                ...settings,
                registration: { ...settings.registration, enabled: e.target.checked },
              })
            }
            className="w-5 h-5 rounded border-(--border-color) text-primary-600 focus:ring-primary-500"
            disabled={isSaving}
          />
          <div>
            <span className="font-medium text-(--text-primary)">
              <Trans>Enable Registration</Trans>
            </span>
            <p className="text-sm text-(--text-muted)">
              <Trans>Allow new users to register accounts</Trans>
            </p>
          </div>
        </label>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={settings.registration.inviteOnly}
            onChange={(e) =>
              setSettings({
                ...settings,
                registration: { ...settings.registration, inviteOnly: e.target.checked },
              })
            }
            className="w-5 h-5 rounded border-(--border-color) text-primary-600 focus:ring-primary-500"
            disabled={isSaving || !settings.registration.enabled}
          />
          <div>
            <span className="font-medium text-(--text-primary)">
              <Trans>Invite Only</Trans>
            </span>
            <p className="text-sm text-(--text-muted)">
              <Trans>Require an invitation code to register</Trans>
            </p>
          </div>
        </label>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={settings.registration.approvalRequired}
            onChange={(e) =>
              setSettings({
                ...settings,
                registration: { ...settings.registration, approvalRequired: e.target.checked },
              })
            }
            className="w-5 h-5 rounded border-(--border-color) text-primary-600 focus:ring-primary-500"
            disabled={isSaving || !settings.registration.enabled}
          />
          <div>
            <span className="font-medium text-(--text-primary)">
              <Trans>Require Approval</Trans>
            </span>
            <p className="text-sm text-(--text-muted)">
              <Trans>New accounts require admin approval</Trans>
            </p>
          </div>
        </label>

        <div className="pt-4">
          <Button variant="primary" onPress={onSave} isDisabled={isSaving}>
            {isSaving ? (
              <Spinner size="xs" variant="white" />
            ) : (
              <Trans>Save Registration Settings</Trans>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
