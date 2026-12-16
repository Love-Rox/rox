/**
 * Bulk Actions Bar Component
 *
 * Selection controls and bulk actions shown in bulk edit mode on the
 * local emojis tab.
 *
 * @module components/admin/emojis/BulkActionsBar
 */

import { Trans } from "@lingui/react/macro";
import { Trash2, CheckSquare, Square, FolderInput } from "lucide-react";
import { Button } from "../../ui/Button";
import { Spinner } from "../../ui/Spinner";
import type { CustomEmoji } from "./types";

/**
 * Props for the BulkActionsBar component.
 */
export interface BulkActionsBarProps {
  /** IDs of currently selected emojis */
  selectedEmojis: Set<string>;
  /** Emojis loaded so far */
  emojis: CustomEmoji[];
  /** Emojis matching the current filters */
  filteredEmojis: CustomEmoji[];
  /** Total number of local emojis on the server */
  totalEmojis: number;
  /** Whether additional emojis are being loaded */
  isLoadingMore: boolean;
  /** Whether a bulk delete is in progress */
  isBulkDeleting: boolean;
  /** Selects all emojis matching the current filters */
  onSelectAllFiltered: () => void;
  /** Loads every emoji and then selects all matching the filters */
  onLoadAndSelectAll: () => void;
  /** Clears the selection */
  onDeselectAll: () => void;
  /** Opens the bulk category dialog */
  onSetCategory: () => void;
  /** Deletes the selected emojis */
  onBulkDelete: () => void;
}

/**
 * Bar with select/deselect, set-category and delete actions for bulk mode.
 */
export function BulkActionsBar({
  selectedEmojis,
  emojis,
  filteredEmojis,
  totalEmojis,
  isLoadingMore,
  isBulkDeleting,
  onSelectAllFiltered,
  onLoadAndSelectAll,
  onDeselectAll,
  onSetCategory,
  onBulkDelete,
}: BulkActionsBarProps) {
  return (
    <div className="mb-4 p-3 bg-primary-50 dark:bg-primary-900/30 border border-primary-200 dark:border-primary-800 rounded-lg">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium text-primary-700 dark:text-primary-300">
          {selectedEmojis.size > 0 ? (
            <Trans>{selectedEmojis.size} selected</Trans>
          ) : (
            <Trans>Click emojis to select</Trans>
          )}
        </span>
        <div className="flex gap-2 ml-auto">
          {emojis.length < totalEmojis ? (
            <>
              <Button variant="secondary" size="sm" onPress={onSelectAllFiltered}>
                <CheckSquare className="w-4 h-4 mr-1" />
                <Trans>Select Visible ({filteredEmojis.length})</Trans>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onPress={onLoadAndSelectAll}
                isDisabled={isLoadingMore}
              >
                {isLoadingMore ? (
                  <Spinner size="xs" />
                ) : (
                  <>
                    <CheckSquare className="w-4 h-4 mr-1" />
                    <Trans>Select All ({totalEmojis})</Trans>
                  </>
                )}
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onPress={onSelectAllFiltered}>
              <CheckSquare className="w-4 h-4 mr-1" />
              <Trans>Select All</Trans>
            </Button>
          )}
          {selectedEmojis.size > 0 && (
            <>
              <Button variant="secondary" size="sm" onPress={onDeselectAll}>
                <Square className="w-4 h-4 mr-1" />
                <Trans>Deselect</Trans>
              </Button>
              <Button variant="secondary" size="sm" onPress={onSetCategory}>
                <FolderInput className="w-4 h-4 mr-1" />
                <Trans>Set Category</Trans>
              </Button>
              <Button variant="danger" size="sm" onPress={onBulkDelete} isDisabled={isBulkDeleting}>
                {isBulkDeleting ? (
                  <Spinner size="xs" />
                ) : (
                  <>
                    <Trash2 className="w-4 h-4 mr-1" />
                    <Trans>Delete</Trans>
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
