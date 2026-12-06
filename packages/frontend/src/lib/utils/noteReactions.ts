/**
 * Helpers for applying realtime reaction updates to notes.
 *
 * @module lib/utils/noteReactions
 */

import type { Note } from "../types/note";

/**
 * Reaction state for a single note, as delivered by the timeline stream.
 */
export interface NoteReactionUpdate {
  /** ID of the note that was reacted to */
  noteId: string;
  /** Full reaction counts for the note */
  counts: Record<string, number>;
  /** Custom emoji URLs keyed by reaction (`:name:`) */
  emojis: Record<string, string>;
}

/**
 * Applies a reaction update to a timeline note.
 *
 * Matches the note itself as well as its embedded renote and reply, so that
 * quoted/renoted notes and reply previews reflect realtime reactions too.
 * Returns the same object reference when nothing matches, so memoized cards
 * do not re-render.
 *
 * @param note - Timeline note to update
 * @param update - Reaction update from the stream
 * @returns The updated note, or `note` itself when no ID matches
 *
 * @example
 * ```ts
 * setNotes((prev) => prev.map((n) => applyNoteReactionUpdate(n, event)));
 * ```
 */
export function applyNoteReactionUpdate(note: Note, update: NoteReactionUpdate): Note {
  const matchesSelf = note.id === update.noteId;
  const matchesRenote = note.renote?.id === update.noteId;
  const matchesReply = note.reply?.id === update.noteId;

  if (!matchesSelf && !matchesRenote && !matchesReply) {
    return note;
  }

  const reactionFields = { reactions: update.counts, reactionEmojis: update.emojis };

  return {
    ...note,
    ...(matchesSelf ? reactionFields : {}),
    ...(matchesRenote && note.renote ? { renote: { ...note.renote, ...reactionFields } } : {}),
    ...(matchesReply && note.reply ? { reply: { ...note.reply, ...reactionFields } } : {}),
  };
}
