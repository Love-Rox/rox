/**
 * Emoji suggestion popup shown under the note composer textarea.
 *
 * @module components/note/NoteComposerEmojiSuggestions
 */

import { Trans } from "@lingui/react/macro";
import { getProxiedImageUrl } from "../../lib/utils/imageProxy";
import type { EmojiSuggestion } from "../../hooks/useEmojiSuggestions";

/**
 * Props for the NoteComposerEmojiSuggestions component.
 */
export interface NoteComposerEmojiSuggestionsProps {
  /** Whether suggestions are loading */
  isEmojiLoading: boolean;
  /** Suggested emojis */
  emojiSuggestions: EmojiSuggestion[];
  /** Index of the keyboard-highlighted suggestion */
  emojiSelectedIndex: number;
  /** Inserts the suggestion at the given index */
  handleEmojiClick: (index: number) => void;
}

/**
 * Emoji suggestion popup shown under the note composer textarea.
 */
export function NoteComposerEmojiSuggestions({
  isEmojiLoading,
  emojiSuggestions,
  emojiSelectedIndex,
  handleEmojiClick,
}: NoteComposerEmojiSuggestionsProps) {
  return (
    <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg overflow-hidden z-50 max-h-60 overflow-y-auto">
      {isEmojiLoading ? (
        <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
          <span className="animate-spin">⏳</span>
          <Trans>Loading...</Trans>
        </div>
      ) : emojiSuggestions.length === 0 ? (
        <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
          <Trans>No emojis found</Trans>
        </div>
      ) : (
        emojiSuggestions.map((suggestion, index) => (
          <div
            key={`${suggestion.name}-${index}`}
            onClick={() => handleEmojiClick(index)}
            onMouseDown={(e) => e.preventDefault()} // Prevent blur
            className={`flex items-center gap-2 px-3 py-2 cursor-pointer ${
              index === emojiSelectedIndex
                ? "bg-primary-50 dark:bg-primary-900/30"
                : "hover:bg-gray-50 dark:hover:bg-gray-700"
            }`}
            role="option"
            aria-selected={index === emojiSelectedIndex}
          >
            {suggestion.isCustom && suggestion.url ? (
              <img
                src={getProxiedImageUrl(suggestion.url) || suggestion.url}
                alt={suggestion.name}
                className="w-6 h-6 object-contain"
              />
            ) : (
              <span className="text-2xl leading-none">{suggestion.emoji}</span>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                :{suggestion.name}:
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
