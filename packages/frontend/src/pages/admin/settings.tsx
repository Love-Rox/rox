"use client";

/**
 * Admin Settings Page
 *
 * Allows administrators to configure instance settings:
 * - Instance metadata (name, description, contact)
 * - Registration settings (enabled, invite-only, approval)
 * - Theme settings (primary color, dark mode)
 */

import { useState, useEffect } from "react";
import { useAtom } from "jotai";
import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { currentUserAtom } from "../../lib/atoms/auth";
import { useApi } from "../../hooks/useApi";
import { Spinner } from "../../components/ui/Spinner";
import { InlineError } from "../../components/ui/ErrorMessage";
import { addToastAtom } from "../../lib/atoms/toast";
import { Layout } from "../../components/layout/Layout";
import { clearInstanceInfoCache } from "../../hooks/useInstanceInfo";
import { AdminLayout } from "../../components/admin/AdminLayout";
import { InstanceSettingsSection } from "../../components/admin/settings/InstanceSettingsSection";
import { RegistrationSettingsSection } from "../../components/admin/settings/RegistrationSettingsSection";
import { ThemeSettingsSection } from "../../components/admin/settings/ThemeSettingsSection";
import { AssetsSettingsSection } from "../../components/admin/settings/AssetsSettingsSection";
import { LegalSettingsSection } from "../../components/admin/settings/LegalSettingsSection";
import type { AdminSettings } from "../../components/admin/settings/types";

export default function AdminSettingsPage() {
  const api = useApi();
  const [currentUser, setCurrentUser] = useAtom(currentUserAtom);
  const [, addToast] = useAtom(addToastAtom);

  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Read tab from URL query parameter
  const getActiveTab = (): "instance" | "registration" | "theme" | "assets" | "legal" => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab && ["instance", "registration", "theme", "assets", "legal"].includes(tab)) {
        return tab as "instance" | "registration" | "theme" | "assets" | "legal";
      }
    }
    return "instance";
  };
  const activeTab = getActiveTab();
  const [assets, setAssets] = useState<{
    icon: string | null;
    darkIcon: string | null;
    banner: string | null;
    favicon: string | null;
    pwaIcon192: string | null;
    pwaIcon512: string | null;
    pwaMaskableIcon192: string | null;
    pwaMaskableIcon512: string | null;
  }>({
    icon: null,
    darkIcon: null,
    banner: null,
    favicon: null,
    pwaIcon192: null,
    pwaIcon512: null,
    pwaMaskableIcon192: null,
    pwaMaskableIcon512: null,
  });
  const [isUploadingAsset, setIsUploadingAsset] = useState<string | null>(null);

  // Check admin access and load settings
  useEffect(() => {
    const loadSettings = async () => {
      if (!api.token) {
        window.location.href = "/login";
        return;
      }

      try {
        // Check if user is admin and restore session
        const sessionResponse = await api.get<{ user: any }>("/api/auth/session");
        if (!sessionResponse.user?.isAdmin) {
          window.location.href = "/timeline";
          return;
        }

        // Update currentUser atom to ensure sidebar shows
        setCurrentUser(sessionResponse.user);

        // Load admin settings and assets
        const [settingsResponse, assetsResponse] = await Promise.all([
          api.get<AdminSettings>("/api/admin/settings"),
          api.get<{
            icon: string | null;
            darkIcon: string | null;
            banner: string | null;
            favicon: string | null;
            pwaIcon192: string | null;
            pwaIcon512: string | null;
            pwaMaskableIcon192: string | null;
            pwaMaskableIcon512: string | null;
          }>("/api/admin/assets"),
        ]);
        setSettings(settingsResponse);
        setAssets(assetsResponse);
      } catch (err) {
        console.error("Failed to load settings:", err);
        setError("Failed to load settings");
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();
  }, [api, setCurrentUser]);

  const handleSaveInstance = async () => {
    if (!settings) return;

    setIsSaving(true);
    setError(null);

    try {
      await api.patch("/api/admin/settings/instance", settings.instance);
      clearInstanceInfoCache();
      addToast({ type: "success", message: t`Instance settings saved` });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save";
      setError(message);
      addToast({ type: "error", message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveRegistration = async () => {
    if (!settings) return;

    setIsSaving(true);
    setError(null);

    try {
      await api.patch("/api/admin/settings/registration", settings.registration);
      clearInstanceInfoCache();
      addToast({ type: "success", message: t`Registration settings saved` });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save";
      setError(message);
      addToast({ type: "error", message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveTheme = async () => {
    if (!settings) return;

    setIsSaving(true);
    setError(null);

    try {
      await api.patch("/api/admin/settings/theme", settings.theme);
      clearInstanceInfoCache();
      addToast({ type: "success", message: t`Theme settings saved` });
      // Reload page to apply new theme
      setTimeout(() => window.location.reload(), 500);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save";
      setError(message);
      addToast({ type: "error", message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAssetUpload = async (
    assetType:
      | "icon"
      | "darkIcon"
      | "banner"
      | "favicon"
      | "pwaIcon192"
      | "pwaIcon512"
      | "pwaMaskableIcon192"
      | "pwaMaskableIcon512",
    file: File,
  ) => {
    setIsUploadingAsset(assetType);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", assetType);

      const response = await fetch("/api/admin/assets/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${api.token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Upload failed");
      }

      const result = await response.json();
      setAssets((prev) => ({ ...prev, [assetType]: result.url }));
      clearInstanceInfoCache();
      addToast({ type: "success", message: t`${assetType} uploaded successfully` });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setError(message);
      addToast({ type: "error", message });
    } finally {
      setIsUploadingAsset(null);
    }
  };

  const handleAssetDelete = async (
    assetType:
      | "icon"
      | "darkIcon"
      | "banner"
      | "favicon"
      | "pwaIcon192"
      | "pwaIcon512"
      | "pwaMaskableIcon192"
      | "pwaMaskableIcon512",
  ) => {
    setIsUploadingAsset(assetType);
    setError(null);

    try {
      await api.delete(`/api/admin/assets/${assetType}`);
      setAssets((prev) => ({ ...prev, [assetType]: null }));
      clearInstanceInfoCache();
      addToast({ type: "success", message: t`${assetType} removed` });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to remove";
      setError(message);
      addToast({ type: "error", message });
    } finally {
      setIsUploadingAsset(null);
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-20">
          <Spinner size="lg" />
        </div>
      </Layout>
    );
  }

  if (!currentUser?.isAdmin) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-20">
          <Spinner size="lg" />
        </div>
      </Layout>
    );
  }

  return (
    <AdminLayout
      currentPath={`/admin/settings?tab=${activeTab}`}
      title={<Trans>Settings</Trans>}
      subtitle={<Trans>Configure your instance settings</Trans>}
    >
      {error && <InlineError message={error} className="mb-4" />}

      {/* Instance Settings */}
      {activeTab === "instance" && settings && (
        <InstanceSettingsSection
          settings={settings}
          setSettings={setSettings}
          isSaving={isSaving}
          onSave={handleSaveInstance}
        />
      )}

      {/* Registration Settings */}
      {activeTab === "registration" && settings && (
        <RegistrationSettingsSection
          settings={settings}
          setSettings={setSettings}
          isSaving={isSaving}
          onSave={handleSaveRegistration}
        />
      )}

      {/* Theme Settings */}
      {activeTab === "theme" && settings && (
        <ThemeSettingsSection
          settings={settings}
          setSettings={setSettings}
          isSaving={isSaving}
          onSave={handleSaveTheme}
        />
      )}

      {/* Assets Settings */}
      {activeTab === "assets" && (
        <AssetsSettingsSection
          assets={assets}
          isUploadingAsset={isUploadingAsset}
          onUpload={handleAssetUpload}
          onDelete={handleAssetDelete}
        />
      )}

      {/* Legal Settings */}
      {activeTab === "legal" && settings && (
        <LegalSettingsSection
          settings={settings}
          setSettings={setSettings}
          isSaving={isSaving}
          onSave={handleSaveInstance}
        />
      )}
    </AdminLayout>
  );
}
