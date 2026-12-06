/**
 * Helpers for note reaction data: applying realtime updates and deciding
 * which reaction data still has to be fetched.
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

/**
 * Which reaction data a note card still has to fetch individually.
 */
export interface ReactionFetchPlan {
  /** Fetch reaction counts and custom emoji URLs (`counts-with-emojis`) */
  fetchCounts: boolean;
  /** Fetch the viewer's own reactions (`my-reactions`) */
  fetchMyReactions: boolean;
}

/**
 * Inputs for {@link getReactionFetchPlan}.
 */
export interface ReactionFetchPlanInput {
  /** Whether the note came with `reactions` from the API or stream */
  hasIncludedReactions: boolean;
  /** Whether the note is from a remote server */
  isRemoteNote: boolean;
  /** Whether the viewer is signed in */
  isSignedIn: boolean;
}

/**
 * Decides which reaction data must still be fetched for a note.
 *
 * Timeline and note APIs include `reactions` (always, `{}` when empty),
 * `reactionEmojis`, and `myReactions` (signed-in viewers only) on notes and
 * their embedded renote/reply. A note without `reactions` comes from an older
 * or partial response (e.g., the backend failed to load reactions), so it falls
 * back to fetching everything individually.
 *
 * Remote notes still fetch counts with `fetchRemote`, because the included
 * counts only cover reactions stored on this server.
 *
 * Streamed new notes include `reactions` but not `myReactions`; the viewer's
 * reactions are treated as empty in that case.
 *
 * @param input - Whether reactions were included, whether the note is remote, and sign-in state
 * @returns Which individual requests are still needed
 *
 * @example
 * ```ts
 * const { fetchCounts, fetchMyReactions } = getReactionFetchPlan({
 *   hasIncludedReactions: note.reactions !== undefined,
 *   isRemoteNote: Boolean(note.user.host),
 *   isSignedIn: Boolean(token),
 * });
 * ```
 */
export function getReactionFetchPlan({
  hasIncludedReactions,
  isRemoteNote,
  isSignedIn,
}: ReactionFetchPlanInput): ReactionFetchPlan {
  return {
    fetchCounts: !hasIncludedReactions || isRemoteNote,
    fetchMyReactions: isSignedIn && !hasIncludedReactions,
  };
}
