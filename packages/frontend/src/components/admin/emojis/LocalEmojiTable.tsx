/**
 * Local Emoji Table Component
 *
 * Renders local custom emojis grouped by category, one table per category.
 *
 * @module components/admin/emojis/LocalEmojiTable
 */

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { Trash2, Edit2, CheckSquare, Square } from "lucide-react";
import { getProxiedImageUrl } from "../../../lib/utils/imageProxy";
import type { CustomEmoji } from "./types";

/**
 * Props for the LocalEmojiTable component.
 */
export interface LocalEmojiTableProps {
  /** Emojis grouped by category name */
  groupedEmojis: Record<string, CustomEmoji[]>;
  /** Whether bulk selection mode is active */
  isBulkMode: boolean;
  /** IDs of currently selected emojis */
  selectedEmojis: Set<string>;
  /** Toggles selection of an emoji in bulk mode */
  onToggleSelection: (emojiId: string) => void;
  /** Opens the edit form for an emoji */
  onEdit: (emoji: CustomEmoji) => void;
  /** Deletes an emoji */
  onDelete: (emoji: CustomEmoji) => void;
}

/**
 * Category-grouped tables of local emojis with row actions or bulk selection.
 */
export function LocalEmojiTable({
  groupedEmojis,
  isBulkMode,
  selectedEmojis,
  onToggleSelection,
  onEdit,
  onDelete,
}: LocalEmojiTableProps) {
  return (
    <div className="space-y-6">
      {Object.entries(groupedEmojis)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([categoryName, categoryEmojis]) => (
          <div key={categoryName}>
            <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
              {categoryName}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-gray-500 dark:text-gray-400 bg-(--bg-tertiary)">
                  <tr>
                    {isBulkMode && <th className="px-3 py-2 w-10"></th>}
                    <th className="px-3 py-2 w-16">
                      <Trans>Image</Trans>
                    </th>
                    <th className="px-3 py-2">
                      <Trans>Name</Trans>
                    </th>
                    <th className="px-3 py-2 hidden sm:table-cell">
                      <Trans>Aliases</Trans>
                    </th>
                    <th className="px-3 py-2 hidden md:table-cell">
                      <Trans>License</Trans>
                    </th>
                    <th className="px-3 py-2 w-16 text-center">
                      <Trans>NSFW</Trans>
                    </th>
                    {!isBulkMode && (
                      <th className="px-3 py-2 w-20 text-right">
                        <Trans>Actions</Trans>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {categoryEmojis.map((emoji) => {
                    const isSelected = selectedEmojis.has(emoji.id);
                    return (
                      <tr
                        key={emoji.id}
                        onClick={isBulkMode ? () => onToggleSelection(emoji.id) : undefined}
                        className={`border-t border-(--border-color) transition-colors ${
                          isBulkMode
                            ? `cursor-pointer ${
                                isSelected
                                  ? "bg-primary-50 dark:bg-primary-900/30"
                                  : "hover:bg-(--bg-secondary)"
                              }`
                            : "hover:bg-(--bg-secondary)"
                        }`}
                      >
                        {isBulkMode && (
                          <td className="px-3 py-2">
                            {isSelected ? (
                              <CheckSquare className="w-5 h-5 text-primary-500" />
                            ) : (
                              <Square className="w-5 h-5 text-gray-400" />
                            )}
                          </td>
                        )}
                        <td className="px-3 py-2">
                          <img
                            src={getProxiedImageUrl(emoji.url) || ""}
                            alt={`:${emoji.name}:`}
                            className="w-8 h-8 object-contain"
                          />
                        </td>
                        <td className="px-3 py-2 font-mono text-xs">:{emoji.name}:</td>
                        <td className="px-3 py-2 hidden sm:table-cell text-gray-500 dark:text-gray-400 text-xs">
                          {emoji.aliases.length > 0 ? emoji.aliases.join(", ") : "-"}
                        </td>
                        <td className="px-3 py-2 hidden md:table-cell text-gray-500 dark:text-gray-400 text-xs">
                          {emoji.license || "-"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {emoji.isSensitive && (
                            <span className="text-xs text-orange-500 bg-orange-100 dark:bg-orange-900/30 px-1.5 py-0.5 rounded">
                              NSFW
                            </span>
                          )}
                        </td>
                        {!isBulkMode && (
                          <td className="px-3 py-2 text-right">
                            <div className="flex gap-1 justify-end">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEdit(emoji);
                                }}
                                className="p-1.5 hover:bg-(--bg-tertiary) rounded"
                                title={t`Edit`}
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDelete(emoji);
                                }}
                                className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-red-500"
                                title={t`Delete`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
    </div>
  );
}
