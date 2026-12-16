/**
 * Mention suggestion popup shown under the note composer textarea.
 *
 * @module components/note/NoteComposerMentionSuggestions
 */

import { Trans } from "@lingui/react/macro";
import { AtSign } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import type { MentionSuggestion } from "../../hooks/useMentionSuggestions";

/**
 * Props for the NoteComposerMentionSuggestions component.
 */
export interface NoteComposerMentionSuggestionsProps {
  /** Whether suggestions are loading */
  isMentionLoading: boolean;
  /** Suggested users */
  mentionSuggestions: MentionSuggestion[];
  /** Index of the keyboard-highlighted suggestion */
  mentionSelectedIndex: number;
  /** Inserts the suggestion at the given index */
  handleMentionClick: (index: number) => void;
}

/**
 * Mention suggestion popup shown under the note composer textarea.
 */
export function NoteComposerMentionSuggestions({
  isMentionLoading,
  mentionSuggestions,
  mentionSelectedIndex,
  handleMentionClick,
}: NoteComposerMentionSuggestionsProps) {
  return (
    <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg overflow-hidden z-50 max-h-60 overflow-y-auto">
      {isMentionLoading ? (
        <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
          <span className="animate-spin">⏳</span>
          <Trans>Loading...</Trans>
        </div>
      ) : mentionSuggestions.length === 0 ? (
        <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
          <Trans>No users found</Trans>
        </div>
      ) : (
        mentionSuggestions.map((suggestion, index) => (
          <div
            key={suggestion.user.id}
            onClick={() => handleMentionClick(index)}
            onMouseDown={(e) => e.preventDefault()} // Prevent blur
            className={`flex items-center gap-2 px-3 py-2 cursor-pointer ${
              index === mentionSelectedIndex
                ? "bg-primary-50 dark:bg-primary-900/30"
                : "hover:bg-gray-50 dark:hover:bg-gray-700"
            }`}
            role="option"
            aria-selected={index === mentionSelectedIndex}
          >
            <Avatar
              src={suggestion.user.avatarUrl}
              alt={suggestion.user.name || suggestion.user.username}
              fallback={suggestion.user.username.slice(0, 2).toUpperCase()}
              size="sm"
            />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                {suggestion.label}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                {suggestion.value}
              </div>
            </div>
            <AtSign className="w-4 h-4 text-gray-400 dark:text-gray-500 shrink-0" />
          </div>
        ))
      )}
    </div>
  );
}
