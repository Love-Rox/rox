/**
 * Note Reaction List Component
 *
 * Reaction pills for a note. The default variant is the interactive list used
 * in the note card's action bar; the compact variant is a smaller, display-only
 * list for embedded (renoted/quoted and reply preview) notes.
 *
 * @module components/note/NoteReactionList
 */

import { getProxiedImageUrl } from "../../lib/utils/imageProxy";
import { sortReactionEntries } from "../../lib/utils/noteReactions";

/**
 * Props for the NoteReactionList component.
 */
export interface NoteReactionListProps {
  /** Reaction counts keyed by reaction (unicode emoji or `:name:`) */
  reactions: Record<string, number> | undefined;
  /** Custom emoji URLs keyed by reaction (`:name:`) */
  reactionEmojis: Record<string, string>;
  /** Whether the note is from a remote server (reactions are display-only) */
  isRemoteNote?: boolean;
  /** Reactions added by the current user */
  myReactions?: string[];
  /** Whether a reaction request is in progress */
  isReacting?: boolean;
  /** Toggles a reaction (default variant, local notes only) */
  onReact?: (reaction: string) => void;
  /** Render the smaller, display-only variant for embedded notes */
  compact?: boolean;
}

/**
 * List of reactions on a note.
 *
 * @example
 * ```tsx
 * <NoteReactionList reactions={counts} reactionEmojis={emojis} compact />
 * ```
 */
export function NoteReactionList({
  reactions,
  reactionEmojis,
  isRemoteNote = false,
  myReactions = [],
  isReacting = false,
  onReact,
  compact = false,
}: NoteReactionListProps) {
  if (!reactions || Object.keys(reactions).length === 0) {
    return null;
  }

  if (compact) {
    return (
      <div
        className="flex items-center gap-1 flex-wrap text-xs text-gray-600 dark:text-gray-400"
        role="group"
        aria-label="Reactions"
      >
        {sortReactionEntries(reactions).map(([emoji, count]) => {
          const isCustomEmoji = emoji.startsWith(":") && emoji.endsWith(":");
          const customEmojiUrl = reactionEmojis[emoji];

          return (
            <div
              key={emoji}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-solid border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800"
              aria-label={`${emoji} reaction. ${count} ${count === 1 ? "reaction" : "reactions"}`}
            >
              {isCustomEmoji && customEmojiUrl ? (
                <img
                  src={getProxiedImageUrl(customEmojiUrl) || ""}
                  alt={emoji}
                  className="h-4 max-w-12 object-contain"
                  loading="lazy"
                />
              ) : (
                <span className="text-base leading-none" aria-hidden="true">
                  {emoji}
                </span>
              )}
              <span className="font-medium text-gray-700 dark:text-gray-300">{count}</span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-1.5 flex-wrap text-sm text-gray-600 dark:text-gray-400"
      role="group"
      aria-label="Reactions"
    >
      {sortReactionEntries(reactions).map(([emoji, count]) => {
        // Check if this is a custom emoji (format: :emoji_name:)
        const isCustomEmoji = emoji.startsWith(":") && emoji.endsWith(":");
        const customEmojiUrl = reactionEmojis[emoji];

        // For remote notes, use div (display-only); for local notes, use button (interactive)
        const ReactionElement = isRemoteNote ? "div" : "button";

        return (
          <ReactionElement
            key={emoji}
            onClick={isRemoteNote ? undefined : () => onReact?.(emoji)}
            disabled={isRemoteNote ? undefined : isReacting}
            className={`
                      flex items-center gap-1.5 px-2.5 py-1 rounded-full
                      transition-all
                      ${
                        isRemoteNote
                          ? "bg-gray-50 dark:bg-gray-800 border border-dashed border-gray-300 dark:border-gray-500 cursor-default opacity-80"
                          : myReactions.includes(emoji)
                            ? "border border-solid bg-primary-100 dark:bg-primary-900/30 border-primary-400 dark:border-primary-600 cursor-pointer"
                            : "border border-solid bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 hover:border-gray-300 dark:hover:border-gray-500 cursor-pointer"
                      }
                    `}
            aria-label={
              isRemoteNote
                ? `${emoji} reaction. ${count} ${count === 1 ? "reaction" : "reactions"}`
                : `${myReactions.includes(emoji) ? "Remove" : "Add"} ${emoji} reaction. ${count} ${count === 1 ? "reaction" : "reactions"}`
            }
            aria-pressed={isRemoteNote ? undefined : myReactions.includes(emoji)}
          >
            {isCustomEmoji && customEmojiUrl ? (
              <img
                src={getProxiedImageUrl(customEmojiUrl) || ""}
                alt={emoji}
                className="h-6 max-w-16 object-contain"
                loading="lazy"
              />
            ) : (
              <span className="text-2xl leading-none" aria-hidden="true">
                {emoji}
              </span>
            )}
            <span className="text-xs font-medium text-gray-700 dark:text-gray-300">{count}</span>
          </ReactionElement>
        );
      })}
    </div>
  );
}
