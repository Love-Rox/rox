/**
 * Assets Settings Section Component
 *
 * Upload and removal of server branding assets (icons, banner, favicon, PWA icons).
 *
 * @module components/admin/settings/AssetsSettingsSection
 */

import { Trans } from "@lingui/react/macro";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/Card";
import { AssetUploadCard } from "../AssetUploadCard";
import type { AssetType, ServerAssets } from "./types";

/**
 * Props for the AssetsSettingsSection component.
 */
export interface AssetsSettingsSectionProps {
  /** Current asset URLs */
  assets: ServerAssets;
  /** Asset type currently being uploaded or removed, if any */
  isUploadingAsset: string | null;
  /** Uploads a file for the given asset type */
  onUpload: (assetType: AssetType, file: File) => void;
  /** Removes the given asset */
  onDelete: (assetType: AssetType) => void;
}

/**
 * Server Assets section of the admin settings page.
 */
export function AssetsSettingsSection({
  assets,
  isUploadingAsset,
  onUpload,
  onDelete,
}: AssetsSettingsSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Trans>Server Assets</Trans>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <p className="text-sm text-(--text-muted)">
          <Trans>
            Upload images for your instance branding. Files are automatically converted to WebP
            format.
          </Trans>
        </p>

        <AssetUploadCard
          type="icon"
          title={<Trans>Instance Icon</Trans>}
          description={<Trans>Used for push notifications and instance branding (max 2MB)</Trans>}
          currentUrl={assets.icon}
          isUploading={isUploadingAsset === "icon"}
          onUpload={(file) => onUpload("icon", file)}
          onDelete={() => onDelete("icon")}
          previewClassName="w-16 h-16 rounded-lg"
        />

        <AssetUploadCard
          type="darkIcon"
          title={<Trans>Dark Mode Icon</Trans>}
          description={
            <Trans>Icon for dark mode. Falls back to standard icon if not set (max 2MB)</Trans>
          }
          currentUrl={assets.darkIcon}
          isUploading={isUploadingAsset === "darkIcon"}
          onUpload={(file) => onUpload("darkIcon", file)}
          onDelete={() => onDelete("darkIcon")}
          previewClassName="w-16 h-16 rounded-lg bg-gray-800"
        />

        <AssetUploadCard
          type="banner"
          title={<Trans>Instance Banner</Trans>}
          description={<Trans>Header image for your instance (max 5MB)</Trans>}
          currentUrl={assets.banner}
          isUploading={isUploadingAsset === "banner"}
          onUpload={(file) => onUpload("banner", file)}
          onDelete={() => onDelete("banner")}
          previewClassName="w-full max-w-md h-32 rounded-lg"
        />

        <AssetUploadCard
          type="favicon"
          title={<Trans>Favicon</Trans>}
          description={<Trans>Browser tab icon, recommended 32x32 or 64x64 (max 512KB)</Trans>}
          currentUrl={assets.favicon}
          isUploading={isUploadingAsset === "favicon"}
          onUpload={(file) => onUpload("favicon", file)}
          onDelete={() => onDelete("favicon")}
          previewClassName="w-8 h-8 rounded"
        />

        <AssetUploadCard
          type="pwaIcon192"
          title={<Trans>PWA Icon (192x192)</Trans>}
          description={
            <Trans>
              Icon for Progressive Web App, 192x192 pixels (max 1MB). Falls back to instance icon if
              not set.
            </Trans>
          }
          currentUrl={assets.pwaIcon192}
          isUploading={isUploadingAsset === "pwaIcon192"}
          onUpload={(file) => onUpload("pwaIcon192", file)}
          onDelete={() => onDelete("pwaIcon192")}
          previewClassName="w-12 h-12 rounded-lg"
        />

        <AssetUploadCard
          type="pwaIcon512"
          title={<Trans>PWA Icon (512x512)</Trans>}
          description={
            <Trans>
              High-res icon for PWA splash screen, 512x512 pixels (max 2MB). Falls back to instance
              icon if not set.
            </Trans>
          }
          currentUrl={assets.pwaIcon512}
          isUploading={isUploadingAsset === "pwaIcon512"}
          onUpload={(file) => onUpload("pwaIcon512", file)}
          onDelete={() => onDelete("pwaIcon512")}
          previewClassName="w-16 h-16 rounded-lg"
        />

        {/* Maskable Icons Section */}
        <div className="border-t border-(--border-color) pt-6 mt-6">
          <h3 className="text-lg font-medium text-(--text-primary) mb-2">
            <Trans>Maskable Icons (Optional)</Trans>
          </h3>
          <p className="text-sm text-(--text-muted) mb-4">
            <Trans>
              Maskable icons are designed to be cropped by the OS into different shapes (circles,
              rounded squares, etc.). These should have important content within a "safe zone"
              (centered 80% of the icon). If not set, only standard icons will be used.
            </Trans>
          </p>

          <div className="space-y-6">
            <AssetUploadCard
              type="pwaMaskableIcon192"
              title={<Trans>PWA Maskable Icon (192x192)</Trans>}
              description={
                <Trans>
                  Maskable icon for PWA with safe zone padding, 192x192 pixels (max 1MB).
                </Trans>
              }
              currentUrl={assets.pwaMaskableIcon192}
              isUploading={isUploadingAsset === "pwaMaskableIcon192"}
              onUpload={(file) => onUpload("pwaMaskableIcon192", file)}
              onDelete={() => onDelete("pwaMaskableIcon192")}
              previewClassName="w-12 h-12 rounded-full"
            />

            <AssetUploadCard
              type="pwaMaskableIcon512"
              title={<Trans>PWA Maskable Icon (512x512)</Trans>}
              description={
                <Trans>
                  High-res maskable icon for PWA with safe zone padding, 512x512 pixels (max 2MB).
                </Trans>
              }
              currentUrl={assets.pwaMaskableIcon512}
              isUploading={isUploadingAsset === "pwaMaskableIcon512"}
              onUpload={(file) => onUpload("pwaMaskableIcon512", file)}
              onDelete={() => onDelete("pwaMaskableIcon512")}
              previewClassName="w-16 h-16 rounded-full"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
