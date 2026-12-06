/**
 * Emoji Form Component
 *
 * Add/edit form for a single custom emoji on the admin emoji page.
 *
 * @module components/admin/emojis/EmojiForm
 */

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { X, Upload } from "lucide-react";
import { getProxiedImageUrl } from "../../../lib/utils/imageProxy";
import { Button } from "../../ui/Button";
import { Spinner } from "../../ui/Spinner";
import type { CustomEmoji } from "./types";

/**
 * Props for the EmojiForm component.
 */
export interface EmojiFormProps {
  /** Emoji being edited, or null when adding a new emoji */
  editingEmoji: CustomEmoji | null;
  /** Known categories, offered as datalist suggestions */
  categories: string[];
  name: string;
  setName: (value: string) => void;
  url: string;
  setUrl: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  aliases: string;
  setAliases: (value: string) => void;
  license: string;
  setLicense: (value: string) => void;
  isSensitive: boolean;
  setIsSensitive: (value: boolean) => void;
  /** Whether an image upload is in progress */
  isUploading: boolean;
  /** File chosen for upload, if any */
  selectedFile: File | null;
  /** Whether a create/update request is in progress */
  isAdding: boolean;
  /** Handler for the image file input */
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  /** Submit handler used when adding a new emoji */
  onAdd: () => void;
  /** Submit handler used when editing an existing emoji */
  onUpdate: () => void;
  /** Closes the form and resets its state */
  onClose: () => void;
}

/**
 * Add/edit form for a custom emoji, including image upload and preview.
 */
export function EmojiForm({
  editingEmoji,
  categories,
  name,
  setName,
  url,
  setUrl,
  category,
  setCategory,
  aliases,
  setAliases,
  license,
  setLicense,
  isSensitive,
  setIsSensitive,
  isUploading,
  selectedFile,
  isAdding,
  onFileSelect,
  onAdd,
  onUpdate,
  onClose,
}: EmojiFormProps) {
  return (
    <div className="mb-6 p-4 bg-(--bg-tertiary) rounded-lg">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">
          {editingEmoji ? <Trans>Edit Emoji</Trans> : <Trans>Add New Emoji</Trans>}
        </h3>
        <button
          onClick={onClose}
          className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">
            <Trans>Name</Trans> *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
            placeholder={t`emoji_name`}
            className="w-full px-3 py-2 border rounded-md"
            pattern="[a-z0-9_-]+"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            <Trans>Lowercase letters, numbers, underscores, and hyphens only</Trans>
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            <Trans>Image</Trans> *
          </label>
          {editingEmoji ? (
            <div className="flex items-center gap-2 px-3 py-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600">
              <img src={getProxiedImageUrl(url) || ""} alt="" className="w-6 h-6 object-contain" />
              <span className="text-sm text-gray-500 dark:text-gray-400 truncate">{url}</span>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-md cursor-pointer hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/30 transition-colors">
                <input
                  type="file"
                  accept="image/png,image/gif,image/webp"
                  onChange={onFileSelect}
                  className="hidden"
                  disabled={isUploading}
                />
                {isUploading ? (
                  <>
                    <Spinner size="xs" />
                    <span className="text-sm">
                      <Trans>Uploading...</Trans>
                    </span>
                  </>
                ) : selectedFile ? (
                  <>
                    <img
                      src={getProxiedImageUrl(url) || ""}
                      alt=""
                      className="w-6 h-6 object-contain"
                    />
                    <span className="text-sm text-green-600">{selectedFile.name}</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      <Trans>Click to upload (PNG, GIF, WebP, max 256KB)</Trans>
                    </span>
                  </>
                )}
              </label>
              {url && !selectedFile && (
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com/emoji.png"
                  className="w-full px-3 py-2 border rounded-md text-sm"
                />
              )}
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            <Trans>Category</Trans>
          </label>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder={t`e.g., reactions, animals`}
            className="w-full px-3 py-2 border rounded-md"
            list="category-list"
          />
          <datalist id="category-list">
            {categories.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            <Trans>Aliases</Trans>
          </label>
          <input
            type="text"
            value={aliases}
            onChange={(e) => setAliases(e.target.value)}
            placeholder={t`comma, separated, aliases`}
            className="w-full px-3 py-2 border rounded-md"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            <Trans>License</Trans>
          </label>
          <input
            type="text"
            value={license}
            onChange={(e) => setLicense(e.target.value)}
            placeholder={t`e.g., CC BY 4.0`}
            className="w-full px-3 py-2 border rounded-md"
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="isSensitive"
            checked={isSensitive}
            onChange={(e) => setIsSensitive(e.target.checked)}
            className="w-4 h-4"
          />
          <label htmlFor="isSensitive" className="text-sm">
            <Trans>Sensitive content (NSFW)</Trans>
          </label>
        </div>
      </div>

      {/* Preview */}
      {url && (
        <div className="mt-4 p-3 bg-white dark:bg-gray-800 rounded border dark:border-gray-600">
          <p className="text-sm font-medium mb-2">
            <Trans>Preview</Trans>
          </p>
          <div className="flex items-center gap-3">
            <img
              src={getProxiedImageUrl(url) || ""}
              alt={`:${name}:`}
              className="w-8 h-8 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
            <span className="text-gray-600 dark:text-gray-400">:{name || "emoji_name"}:</span>
          </div>
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <Button
          variant="primary"
          onPress={editingEmoji ? onUpdate : onAdd}
          isDisabled={isAdding || !name.trim() || (!editingEmoji && !url.trim())}
        >
          {isAdding ? (
            <Spinner size="xs" />
          ) : editingEmoji ? (
            <Trans>Update Emoji</Trans>
          ) : (
            <Trans>Add Emoji</Trans>
          )}
        </Button>
        <Button variant="secondary" onPress={onClose}>
          <Trans>Cancel</Trans>
        </Button>
      </div>
    </div>
  );
}
