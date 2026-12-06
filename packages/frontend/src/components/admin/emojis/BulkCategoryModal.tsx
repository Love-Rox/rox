/**
 * Bulk Category Modal Component
 *
 * Dialog for assigning a category to all selected emojis at once.
 *
 * @module components/admin/emojis/BulkCategoryModal
 */

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { X } from "lucide-react";
import { Button } from "../../ui/Button";
import { Spinner } from "../../ui/Spinner";

/**
 * Props for the BulkCategoryModal component.
 */
export interface BulkCategoryModalProps {
  /** IDs of currently selected emojis */
  selectedEmojis: Set<string>;
  /** Known categories */
  categories: string[];
  /** Category to apply ("" for uncategorized) */
  bulkCategory: string;
  setBulkCategory: (value: string) => void;
  /** Whether the bulk update is in progress */
  isBulkUpdating: boolean;
  /** Closes the dialog and clears the pending category */
  onClose: () => void;
  /** Applies the category to the selected emojis */
  onApply: () => void;
}

/**
 * Modal for setting the category of selected emojis.
 */
export function BulkCategoryModal({
  selectedEmojis,
  categories,
  bulkCategory,
  setBulkCategory,
  isBulkUpdating,
  onClose,
  onApply,
}: BulkCategoryModalProps) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md mx-4 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">
            <Trans>Set Category</Trans>
          </h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          <Trans>Set category for {selectedEmojis.size} selected emojis</Trans>
        </p>

        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">
            <Trans>Category</Trans>
          </label>
          <div className="flex gap-2">
            <select
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value)}
              className="flex-1 px-3 py-2 border rounded-md dark:bg-gray-700 dark:border-gray-600"
            >
              <option value="">{t`Uncategorized`}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value)}
              placeholder={t`Or enter new category`}
              className="flex-1 px-3 py-2 border rounded-md dark:bg-gray-700 dark:border-gray-600"
            />
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          <Button variant="secondary" onPress={onClose}>
            <Trans>Cancel</Trans>
          </Button>
          <Button variant="primary" onPress={onApply} isDisabled={isBulkUpdating}>
            {isBulkUpdating ? <Spinner size="xs" /> : <Trans>Apply</Trans>}
          </Button>
        </div>
      </div>
    </div>
  );
}
