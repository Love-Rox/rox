/**
 * Banner offering to restore or discard an unsaved draft in the note composer.
 *
 * @module components/note/NoteComposerDraftBanner
 */

import { Trans } from "@lingui/react/macro";
import { Button } from "../ui/Button";

/**
 * Props for the NoteComposerDraftBanner component.
 */
export interface NoteComposerDraftBannerProps {
  /** Restores the saved draft into the composer */
  onRestore: () => void;
  /** Discards the saved draft */
  onDiscard: () => void;
}

/**
 * Banner offering to restore or discard an unsaved draft in the note composer.
 */
export function NoteComposerDraftBanner({ onRestore, onDiscard }: NoteComposerDraftBannerProps) {
  return (
    <div className="mb-4 rounded-md bg-blue-50 dark:bg-blue-900/30 p-3 border border-blue-200 dark:border-blue-800">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg
            className="w-5 h-5 text-blue-600 dark:text-blue-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <span className="text-sm font-medium text-blue-900 dark:text-blue-100">
            <Trans>You have an unsaved draft</Trans>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onPress={onRestore}
            className="text-blue-700 dark:text-blue-300 hover:text-blue-800 dark:hover:text-blue-200"
          >
            <Trans>Restore</Trans>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onPress={onDiscard}
            className="text-gray-600 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
          >
            <Trans>Discard</Trans>
          </Button>
        </div>
      </div>
    </div>
  );
}
