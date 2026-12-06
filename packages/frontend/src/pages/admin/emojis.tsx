"use client";

/**
 * Admin Custom Emojis Page
 *
 * Allows administrators to manage custom emojis for the instance.
 * Features: add, edit, delete, and categorize custom emojis.
 */

import { useState, useEffect, useCallback } from "react";
import { useAtom } from "jotai";
import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { Plus, RefreshCw, X, CheckSquare } from "lucide-react";
import { currentUserAtom } from "../../lib/atoms/auth";
import { useApi } from "../../hooks/useApi";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Spinner } from "../../components/ui/Spinner";
import { InlineError } from "../../components/ui/ErrorMessage";
import { addToastAtom } from "../../lib/atoms/toast";
import { AdminLayout } from "../../components/admin/AdminLayout";
import { EmojiForm } from "../../components/admin/emojis/EmojiForm";
import { LocalEmojisTab } from "../../components/admin/emojis/LocalEmojisTab";
import { RemoteEmojisTab } from "../../components/admin/emojis/RemoteEmojisTab";
import { ImportTab } from "../../components/admin/emojis/ImportTab";
import { BulkCategoryModal } from "../../components/admin/emojis/BulkCategoryModal";
import type {
  CustomEmoji,
  EmojisResponse,
  CategoriesResponse,
  RemoteEmojisResponse,
  ImportResult,
  TabType,
} from "../../components/admin/emojis/types";

export default function AdminEmojisPage() {
  const [, setCurrentUser] = useAtom(currentUserAtom);
  const api = useApi();
  const [, addToast] = useAtom(addToastAtom);

  const [emojis, setEmojis] = useState<CustomEmoji[]>([]);
  const [totalEmojis, setTotalEmojis] = useState(0);
  const [categories, setCategories] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // Read tab from URL query parameter
  const getActiveTab = (): TabType => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab && ["local", "remote", "import"].includes(tab)) {
        return tab as TabType;
      }
    }
    return "local";
  };
  const activeTab = getActiveTab();

  // Remote emojis state
  const [remoteEmojis, setRemoteEmojis] = useState<CustomEmoji[]>([]);
  const [remoteHosts, setRemoteHosts] = useState<string[]>([]);
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [filterHost, setFilterHost] = useState<string>("");
  const [adoptingEmoji, setAdoptingEmoji] = useState<string | null>(null);

  // ZIP import state
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingEmoji, setEditingEmoji] = useState<CustomEmoji | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("");
  const [aliases, setAliases] = useState("");
  const [license, setLicense] = useState("");
  const [isSensitive, setIsSensitive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Filter state
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  // Bulk selection state
  const [selectedEmojis, setSelectedEmojis] = useState<Set<string>>(new Set());
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [showBulkCategoryModal, setShowBulkCategoryModal] = useState(false);
  const [bulkCategory, setBulkCategory] = useState("");

  const loadEmojis = useCallback(
    async (loadAll = false) => {
      if (!api.token) return;

      try {
        // First, get initial batch and total count
        const response = await api.get<EmojisResponse>("/api/emojis?limit=100");
        setTotalEmojis(response.total);

        if (loadAll && response.total > response.emojis.length) {
          // Load all emojis if requested and there are more
          setIsLoadingMore(true);
          const allResponse = await api.get<EmojisResponse>(`/api/emojis?limit=${response.total}`);
          setEmojis(allResponse.emojis);
          setIsLoadingMore(false);
        } else {
          setEmojis(response.emojis);
        }
      } catch (err) {
        console.error("Failed to load emojis:", err);
        setError("Failed to load custom emojis");
        setIsLoadingMore(false);
      }
    },
    [api],
  );

  const loadCategories = useCallback(async () => {
    if (!api.token) return;

    try {
      const response = await api.get<CategoriesResponse>("/api/emojis/categories");
      setCategories(response.categories);
    } catch (err) {
      console.error("Failed to load categories:", err);
    }
  }, [api]);

  const loadRemoteEmojis = useCallback(async () => {
    if (!api.token) return;

    setIsLoadingRemote(true);
    try {
      const params = filterHost ? `?host=${encodeURIComponent(filterHost)}` : "";
      const response = await api.get<RemoteEmojisResponse>(`/api/emojis/remote${params}`);
      setRemoteEmojis(response.emojis);
      setRemoteHosts(response.hosts);
    } catch (err) {
      console.error("Failed to load remote emojis:", err);
      addToast({
        type: "error",
        message: t`Failed to load remote emojis`,
      });
    } finally {
      setIsLoadingRemote(false);
    }
  }, [api, filterHost, addToast]);

  const handleAdoptEmoji = async (emoji: CustomEmoji) => {
    if (!api.token || !emoji.id) return;

    setAdoptingEmoji(emoji.id);
    try {
      await api.post("/api/emojis/adopt", {
        emojiId: emoji.id,
      });

      addToast({
        type: "success",
        message: t`Emoji ":${emoji.name}:" adopted as local emoji`,
      });

      // Reload both local and remote emojis
      await Promise.all([loadEmojis(), loadRemoteEmojis()]);
    } catch (err) {
      console.error("Failed to adopt emoji:", err);
      addToast({
        type: "error",
        message: err instanceof Error ? err.message : t`Failed to adopt emoji`,
      });
    } finally {
      setAdoptingEmoji(null);
    }
  };

  const processZipFile = async (file: File) => {
    if (!api.token) return;

    // Validate file type
    if (!file.name.endsWith(".zip")) {
      addToast({
        type: "error",
        message: t`Please select a ZIP file`,
      });
      return;
    }

    // Validate file size (50MB max)
    if (file.size > 50 * 1024 * 1024) {
      addToast({
        type: "error",
        message: t`File too large. Maximum size: 50MB`,
      });
      return;
    }

    setIsImporting(true);
    setImportResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      // Use AbortController for timeout (5 minutes for large imports)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5 * 60 * 1000);

      const response = await fetch("/api/emojis/import", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${api.token}`,
        },
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorMessage = "Import failed";
        try {
          const error = await response.json();
          errorMessage = error.error || errorMessage;
        } catch {
          // Response might not be JSON
          errorMessage = `Import failed with status ${response.status}`;
        }
        throw new Error(errorMessage);
      }

      const result: ImportResult = await response.json();
      setImportResult(result);

      addToast({
        type: result.failed > 0 ? "info" : "success",
        message: t`Import complete: ${result.success} added, ${result.skipped} skipped, ${result.failed} failed`,
      });

      // Reload emojis and categories
      await Promise.all([loadEmojis(), loadCategories()]);
    } catch (err) {
      console.error("Failed to import emojis:", err);
      let errorMessage = t`Failed to import emojis`;
      if (err instanceof Error) {
        if (err.name === "AbortError") {
          errorMessage = t`Import timed out. The server may still be processing. Please check back later.`;
        } else {
          errorMessage = err.message;
        }
      }
      addToast({
        type: "error",
        message: errorMessage,
      });
    } finally {
      setIsImporting(false);
      setIsDragging(false);
    }
  };

  const handleZipImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processZipFile(file);
    // Reset file input
    e.target.value = "";
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processZipFile(file);
  };

  // Check admin access and load emojis
  useEffect(() => {
    const checkAccess = async () => {
      if (!api.token) {
        window.location.href = "/login";
        return;
      }

      try {
        // Check if user is admin and restore session
        const sessionResponse = await api.get<{ user: { isAdmin?: boolean } }>("/api/auth/session");
        if (!sessionResponse.user?.isAdmin) {
          window.location.href = "/timeline";
          return;
        }

        // Update currentUser atom to ensure sidebar shows
        setCurrentUser(sessionResponse.user as any);

        await Promise.all([loadEmojis(), loadCategories()]);
      } catch (err) {
        console.error("Access check failed:", err);
        setError("Access denied");
      } finally {
        setIsLoading(false);
      }
    };

    checkAccess();
  }, [api, loadEmojis, loadCategories, setCurrentUser]);

  // Load remote emojis when switching to remote tab
  useEffect(() => {
    if (activeTab === "remote" && remoteEmojis.length === 0) {
      loadRemoteEmojis();
    }
  }, [activeTab, remoteEmojis.length, loadRemoteEmojis]);

  const resetForm = () => {
    setName("");
    setUrl("");
    setCategory("");
    setAliases("");
    setLicense("");
    setIsSensitive(false);
    setEditingEmoji(null);
    setShowAddForm(false);
    setSelectedFile(null);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !api.token) return;

    // Validate file type
    const allowedTypes = ["image/png", "image/gif", "image/webp", "image/apng"];
    if (!allowedTypes.includes(file.type)) {
      addToast({
        type: "error",
        message: t`Invalid file type. Allowed: PNG, GIF, WebP, APNG`,
      });
      return;
    }

    // Validate file size (256KB max)
    if (file.size > 256 * 1024) {
      addToast({
        type: "error",
        message: t`File too large. Maximum size: 256KB`,
      });
      return;
    }

    setSelectedFile(file);
    setIsUploading(true);

    try {
      // Upload file using FormData
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/emojis/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${api.token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Upload failed");
      }

      const data = await response.json();
      setUrl(data.url);

      addToast({
        type: "success",
        message: t`File uploaded successfully`,
      });
    } catch (err) {
      console.error("Failed to upload file:", err);
      addToast({
        type: "error",
        message: err instanceof Error ? err.message : t`Failed to upload file`,
      });
      setSelectedFile(null);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddEmoji = async () => {
    if (!api.token || !name.trim() || !url.trim()) return;

    setIsAdding(true);
    try {
      await api.post("/api/emojis/create", {
        name: name.trim().toLowerCase(),
        url: url.trim(),
        category: category.trim() || null,
        aliases: aliases.trim() ? aliases.split(",").map((a) => a.trim()) : [],
        license: license.trim() || null,
        isSensitive,
      });

      addToast({
        type: "success",
        message: t`Emoji ":${name}:" added successfully`,
      });

      resetForm();
      await Promise.all([loadEmojis(), loadCategories()]);
    } catch (err) {
      console.error("Failed to add emoji:", err);
      addToast({
        type: "error",
        message: err instanceof Error ? err.message : t`Failed to add emoji`,
      });
    } finally {
      setIsAdding(false);
    }
  };

  const handleUpdateEmoji = async () => {
    if (!api.token || !editingEmoji || !name.trim()) return;

    setIsAdding(true);
    try {
      await api.patch(`/api/emojis/${editingEmoji.id}`, {
        name: name.trim().toLowerCase(),
        category: category.trim() || null,
        aliases: aliases.trim() ? aliases.split(",").map((a) => a.trim()) : [],
        license: license.trim() || null,
        isSensitive,
      });

      addToast({
        type: "success",
        message: t`Emoji updated successfully`,
      });

      resetForm();
      await Promise.all([loadEmojis(), loadCategories()]);
    } catch (err) {
      console.error("Failed to update emoji:", err);
      addToast({
        type: "error",
        message: err instanceof Error ? err.message : t`Failed to update emoji`,
      });
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteEmoji = async (emoji: CustomEmoji) => {
    if (!api.token) return;
    if (!confirm(t`Are you sure you want to delete ":${emoji.name}:"?`)) return;

    try {
      await api.delete(`/api/emojis/${emoji.id}`);

      addToast({
        type: "success",
        message: t`Emoji ":${emoji.name}:" deleted`,
      });

      await Promise.all([loadEmojis(), loadCategories()]);
    } catch (err) {
      console.error("Failed to delete emoji:", err);
      addToast({
        type: "error",
        message: err instanceof Error ? err.message : t`Failed to delete emoji`,
      });
    }
  };

  const handleEditEmoji = (emoji: CustomEmoji) => {
    setEditingEmoji(emoji);
    setName(emoji.name);
    setUrl(emoji.url);
    setCategory(emoji.category || "");
    setAliases(emoji.aliases.join(", "));
    setLicense(emoji.license || "");
    setIsSensitive(emoji.isSensitive);
    setShowAddForm(true);
  };

  // Bulk selection handlers
  const toggleBulkMode = () => {
    setIsBulkMode(!isBulkMode);
    if (isBulkMode) {
      setSelectedEmojis(new Set());
    }
  };

  const toggleEmojiSelection = (emojiId: string) => {
    setSelectedEmojis((prev) => {
      const next = new Set(prev);
      if (next.has(emojiId)) {
        next.delete(emojiId);
      } else {
        next.add(emojiId);
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedEmojis(new Set(filteredEmojis.map((e) => e.id)));
  };

  const loadAndSelectAll = async () => {
    // Load all emojis first, then select them
    if (emojis.length < totalEmojis) {
      setIsLoadingMore(true);
      try {
        const allResponse = await api.get<EmojisResponse>(`/api/emojis?limit=${totalEmojis}`);
        const allEmojis = allResponse.emojis;
        setEmojis(allEmojis);
        // Apply filters and select all matching
        const filtered = allEmojis.filter((emoji) => {
          if (filterCategory && emoji.category !== filterCategory) return false;
          if (searchQuery) {
            const query = searchQuery.toLowerCase();
            return (
              emoji.name.toLowerCase().includes(query) ||
              emoji.aliases.some((a) => a.toLowerCase().includes(query))
            );
          }
          return true;
        });
        setSelectedEmojis(new Set(filtered.map((e) => e.id)));
      } catch (err) {
        console.error("Failed to load all emojis:", err);
        addToast({
          type: "error",
          message: t`Failed to load all emojis`,
        });
      } finally {
        setIsLoadingMore(false);
      }
    } else {
      // All emojis already loaded, just select filtered
      setSelectedEmojis(new Set(filteredEmojis.map((e) => e.id)));
    }
  };

  const deselectAll = () => {
    setSelectedEmojis(new Set());
  };

  const handleBulkDelete = async () => {
    if (selectedEmojis.size === 0) return;

    const confirmed = window.confirm(
      t`Are you sure you want to delete ${selectedEmojis.size} emojis? This action cannot be undone.`,
    );
    if (!confirmed) return;

    setIsBulkDeleting(true);
    try {
      const idsToDelete = Array.from(selectedEmojis);
      const BATCH_SIZE = 1000;
      let totalDeleted = 0;
      const allDeletedIds: string[] = [];

      // Process in batches of 1000
      for (let i = 0; i < idsToDelete.length; i += BATCH_SIZE) {
        const batch = idsToDelete.slice(i, i + BATCH_SIZE);
        const result = await api.post<{
          success: number;
          notFound: number;
          details: { deleted: string[]; notFound: string[] };
        }>("/api/emojis/bulk-delete", {
          ids: batch,
        });
        totalDeleted += result.success;
        allDeletedIds.push(...result.details.deleted);
      }

      addToast({
        type: "success",
        message: t`Deleted ${totalDeleted} emojis`,
      });

      // Remove deleted emojis from state and update total count
      setEmojis((prev) => prev.filter((e) => !allDeletedIds.includes(e.id)));
      setTotalEmojis((prev) => Math.max(0, prev - totalDeleted));
      setSelectedEmojis(new Set());
      setIsBulkMode(false);
    } catch (err) {
      console.error("Failed to bulk delete emojis:", err);
      addToast({
        type: "error",
        message: err instanceof Error ? err.message : t`Failed to delete emojis`,
      });
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkCategoryUpdate = async () => {
    if (selectedEmojis.size === 0) return;

    setIsBulkUpdating(true);
    try {
      const idsToUpdate = Array.from(selectedEmojis);
      const BATCH_SIZE = 1000;
      let totalUpdated = 0;
      const allUpdatedIds: string[] = [];

      // Process in batches of 1000
      for (let i = 0; i < idsToUpdate.length; i += BATCH_SIZE) {
        const batch = idsToUpdate.slice(i, i + BATCH_SIZE);
        const result = await api.post<{
          success: number;
          notFound: number;
          details: { updated: string[]; notFound: string[] };
        }>("/api/emojis/bulk-update", {
          ids: batch,
          category: bulkCategory || null,
        });
        totalUpdated += result.success;
        allUpdatedIds.push(...result.details.updated);
      }

      addToast({
        type: "success",
        message: t`Updated ${totalUpdated} emojis`,
      });

      // Update emojis in state
      setEmojis((prev) =>
        prev.map((e) =>
          allUpdatedIds.includes(e.id) ? { ...e, category: bulkCategory || null } : e,
        ),
      );
      setShowBulkCategoryModal(false);
      setBulkCategory("");
      setSelectedEmojis(new Set());
      setIsBulkMode(false);
      loadCategories();
    } catch (err) {
      console.error("Failed to bulk update emojis:", err);
      addToast({
        type: "error",
        message: err instanceof Error ? err.message : t`Failed to update emojis`,
      });
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Filter emojis
  const filteredEmojis = emojis.filter((emoji) => {
    if (filterCategory && emoji.category !== filterCategory) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        emoji.name.toLowerCase().includes(query) ||
        emoji.aliases.some((a) => a.toLowerCase().includes(query))
      );
    }
    return true;
  });

  // Group emojis by category
  const groupedEmojis = filteredEmojis.reduce(
    (acc, emoji) => {
      const cat = emoji.category || "Uncategorized";
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(emoji);
      return acc;
    },
    {} as Record<string, CustomEmoji[]>,
  );

  if (isLoading) {
    return (
      <AdminLayout
        currentPath="/admin/emojis"
        title={<Trans>Custom Emojis</Trans>}
        subtitle={<Trans>Manage custom emojis for your instance</Trans>}
      >
        <div className="flex items-center justify-center py-12">
          <Spinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  if (error) {
    return (
      <AdminLayout
        currentPath="/admin/emojis"
        title={<Trans>Custom Emojis</Trans>}
        subtitle={<Trans>Manage custom emojis for your instance</Trans>}
      >
        <InlineError message={error} />
      </AdminLayout>
    );
  }

  // Build actions based on active tab
  const headerActions = [];
  if (activeTab === "local") {
    headerActions.push({
      key: "bulk-mode",
      label: isBulkMode ? <Trans>Exit Bulk Mode</Trans> : <Trans>Bulk Edit</Trans>,
      icon: isBulkMode ? <X className="w-4 h-4" /> : <CheckSquare className="w-4 h-4" />,
      onPress: toggleBulkMode,
      variant: isBulkMode ? "primary" : "secondary",
    });
    headerActions.push({
      key: "refresh",
      label: <Trans>Refresh</Trans>,
      icon: <RefreshCw className="w-4 h-4" />,
      onPress: () => loadEmojis(),
      variant: "secondary",
    });
    if (!isBulkMode) {
      headerActions.push({
        key: "add",
        label: <Trans>Add Emoji</Trans>,
        icon: <Plus className="w-4 h-4" />,
        onPress: () => {
          resetForm();
          setShowAddForm(true);
        },
        variant: "primary",
      });
    }
  } else if (activeTab === "remote") {
    headerActions.push({
      key: "refresh",
      label: <Trans>Refresh</Trans>,
      icon: <RefreshCw className="w-4 h-4" />,
      onPress: () => loadRemoteEmojis(),
      variant: "secondary",
    });
  }

  return (
    <AdminLayout
      currentPath={`/admin/emojis?tab=${activeTab}`}
      title={<Trans>Custom Emojis</Trans>}
      subtitle={<Trans>Manage custom emojis for your instance</Trans>}
      actions={headerActions as any}
    >
      <div className="max-w-6xl mx-auto">
        <Card>
          <CardHeader className="sr-only">
            <CardTitle>
              <Trans>Emoji Management</Trans>
            </CardTitle>
          </CardHeader>

          <CardContent>
            {/* Add/Edit Form */}
            {showAddForm && (
              <EmojiForm
                editingEmoji={editingEmoji}
                categories={categories}
                name={name}
                setName={setName}
                url={url}
                setUrl={setUrl}
                category={category}
                setCategory={setCategory}
                aliases={aliases}
                setAliases={setAliases}
                license={license}
                setLicense={setLicense}
                isSensitive={isSensitive}
                setIsSensitive={setIsSensitive}
                isUploading={isUploading}
                selectedFile={selectedFile}
                isAdding={isAdding}
                onFileSelect={handleFileSelect}
                onAdd={handleAddEmoji}
                onUpdate={handleUpdateEmoji}
                onClose={resetForm}
              />
            )}

            {/* LOCAL EMOJIS TAB */}
            {activeTab === "local" && (
              <LocalEmojisTab
                emojis={emojis}
                filteredEmojis={filteredEmojis}
                groupedEmojis={groupedEmojis}
                totalEmojis={totalEmojis}
                categories={categories}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                filterCategory={filterCategory}
                setFilterCategory={setFilterCategory}
                isBulkMode={isBulkMode}
                selectedEmojis={selectedEmojis}
                isLoadingMore={isLoadingMore}
                isBulkDeleting={isBulkDeleting}
                onSelectAllFiltered={selectAllFiltered}
                onLoadAndSelectAll={loadAndSelectAll}
                onDeselectAll={deselectAll}
                onOpenBulkCategory={() => setShowBulkCategoryModal(true)}
                onBulkDelete={handleBulkDelete}
                onToggleSelection={toggleEmojiSelection}
                onEdit={handleEditEmoji}
                onDelete={handleDeleteEmoji}
                onLoadAll={() => loadEmojis(true)}
              />
            )}

            {/* REMOTE EMOJIS TAB */}
            {activeTab === "remote" && (
              <RemoteEmojisTab
                remoteEmojis={remoteEmojis}
                remoteHosts={remoteHosts}
                isLoadingRemote={isLoadingRemote}
                filterHost={filterHost}
                setFilterHost={setFilterHost}
                adoptingEmoji={adoptingEmoji}
                onAdopt={handleAdoptEmoji}
              />
            )}

            {/* BULK IMPORT TAB */}
            {activeTab === "import" && (
              <ImportTab
                isImporting={isImporting}
                isDragging={isDragging}
                importResult={importResult}
                onZipImport={handleZipImport}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bulk Category Modal */}
      {showBulkCategoryModal && (
        <BulkCategoryModal
          selectedEmojis={selectedEmojis}
          categories={categories}
          bulkCategory={bulkCategory}
          setBulkCategory={setBulkCategory}
          isBulkUpdating={isBulkUpdating}
          onClose={() => {
            setShowBulkCategoryModal(false);
            setBulkCategory("");
          }}
          onApply={handleBulkCategoryUpdate}
        />
      )}
    </AdminLayout>
  );
}
