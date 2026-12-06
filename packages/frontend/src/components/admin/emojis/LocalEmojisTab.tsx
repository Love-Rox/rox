/**
 * Local Emojis Tab Component
 *
 * Content of the "local" tab on the admin emoji page: bulk actions, filters,
 * the category-grouped emoji list, and count/load-more footer.
 *
 * @module components/admin/emojis/LocalEmojisTab
 */

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { Smile } from "lucide-react";
import { Button } from "../../ui/Button";
import { Spinner } from "../../ui/Spinner";
import { BulkActionsBar } from "./BulkActionsBar";
import { LocalEmojiTable } from "./LocalEmojiTable";
import type { CustomEmoji } from "./types";

/**
 * Props for the LocalEmojisTab component.
 */
export interface LocalEmojisTabProps {
  /** Emojis loaded so far */
  emojis: CustomEmoji[];
  /** Emojis matching the current filters */
  filteredEmojis: CustomEmoji[];
  /** Filtered emojis grouped by category name */
  groupedEmojis: Record<string, CustomEmoji[]>;
  /** Total number of local emojis on the server */
  totalEmojis: number;
  /** Known categories */
  categories: string[];
  /** Search text filter */
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  /** Category filter ("" for all) */
  filterCategory: string;
  setFilterCategory: (value: string) => void;
  /** Whether bulk selection mode is active */
  isBulkMode: boolean;
  /** IDs of currently selected emojis */
  selectedEmojis: Set<string>;
  /** Whether additional emojis are being loaded */
  isLoadingMore: boolean;
  /** Whether a bulk delete is in progress */
  isBulkDeleting: boolean;
  onSelectAllFiltered: () => void;
  onLoadAndSelectAll: () => void;
  onDeselectAll: () => void;
  onOpenBulkCategory: () => void;
  onBulkDelete: () => void;
  onToggleSelection: (emojiId: string) => void;
  onEdit: (emoji: CustomEmoji) => void;
  onDelete: (emoji: CustomEmoji) => void;
  /** Loads all remaining emojis */
  onLoadAll: () => void;
}

/**
 * Local custom emoji management view.
 */
export function LocalEmojisTab({
  emojis,
  filteredEmojis,
  groupedEmojis,
  totalEmojis,
  categories,
  searchQuery,
  setSearchQuery,
  filterCategory,
  setFilterCategory,
  isBulkMode,
  selectedEmojis,
  isLoadingMore,
  isBulkDeleting,
  onSelectAllFiltered,
  onLoadAndSelectAll,
  onDeselectAll,
  onOpenBulkCategory,
  onBulkDelete,
  onToggleSelection,
  onEdit,
  onDelete,
  onLoadAll,
}: LocalEmojisTabProps) {
  return (
    <>
      {/* Bulk Actions Bar */}
      {isBulkMode && (
        <BulkActionsBar
          selectedEmojis={selectedEmojis}
          emojis={emojis}
          filteredEmojis={filteredEmojis}
          totalEmojis={totalEmojis}
          isLoadingMore={isLoadingMore}
          isBulkDeleting={isBulkDeleting}
          onSelectAllFiltered={onSelectAllFiltered}
          onLoadAndSelectAll={onLoadAndSelectAll}
          onDeselectAll={onDeselectAll}
          onSetCategory={onOpenBulkCategory}
          onBulkDelete={onBulkDelete}
        />
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-4">
        <div className="flex-1 min-w-50">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t`Search emojis...`}
            className="w-full px-3 py-2 border rounded-md"
          />
        </div>
        <div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 border rounded-md"
          >
            <option value="">{t`All Categories`}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Emoji List */}
      {emojis.length === 0 ? (
        <div className="text-center py-12">
          <Smile className="w-12 h-12 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
          <p className="text-gray-500 dark:text-gray-400">
            <Trans>No custom emojis yet</Trans>
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            <Trans>Add your first custom emoji to get started</Trans>
          </p>
        </div>
      ) : filteredEmojis.length === 0 ? (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">
          <Trans>No emojis match your search</Trans>
        </div>
      ) : (
        <LocalEmojiTable
          groupedEmojis={groupedEmojis}
          isBulkMode={isBulkMode}
          selectedEmojis={selectedEmojis}
          onToggleSelection={onToggleSelection}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      )}

      {/* Stats and Load More */}
      <div className="mt-6 pt-4 border-t dark:border-gray-700 flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm text-gray-500 dark:text-gray-400">
          {emojis.length < totalEmojis ? (
            <Trans>
              Showing {emojis.length} of {totalEmojis} emojis
            </Trans>
          ) : (
            <Trans>Total: {totalEmojis} emojis</Trans>
          )}
          {categories.length > 0 && (
            <span className="ml-4">
              <Trans>{categories.length} categories</Trans>
            </span>
          )}
        </div>
        {emojis.length < totalEmojis && (
          <Button variant="secondary" size="sm" onPress={onLoadAll} isDisabled={isLoadingMore}>
            {isLoadingMore ? (
              <>
                <Spinner size="xs" />
                <span className="ml-1">
                  <Trans>Loading...</Trans>
                </span>
              </>
            ) : (
              <Trans>Load All ({totalEmojis - emojis.length} more)</Trans>
            )}
          </Button>
        )}
      </div>
    </>
  );
}
