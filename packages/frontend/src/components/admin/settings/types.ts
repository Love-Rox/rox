/**
 * Shared types for the admin settings page sections.
 *
 * @module components/admin/settings/types
 */

/**
 * Instance settings as returned by `GET /api/admin/settings`.
 */
export interface AdminSettings {
  registration: {
    enabled: boolean;
    inviteOnly: boolean;
    approvalRequired: boolean;
  };
  instance: {
    name: string;
    description: string;
    maintainerEmail: string;
    iconUrl: string | null;
    bannerUrl: string | null;
    faviconUrl: string | null;
    tosUrl: string | null;
    privacyPolicyUrl: string | null;
    sourceCodeUrl: string | null;
  };
  theme: {
    primaryColor: string;
    darkMode: "light" | "dark" | "system";
    nodeInfoThemeColor: string | null;
  };
}

/**
 * Server asset kinds that can be uploaded from the assets section.
 */
export type AssetType =
  | "icon"
  | "darkIcon"
  | "banner"
  | "favicon"
  | "pwaIcon192"
  | "pwaIcon512"
  | "pwaMaskableIcon192"
  | "pwaMaskableIcon512";

/**
 * Current server asset URLs, keyed by asset kind.
 */
export type ServerAssets = Record<AssetType, string | null>;
