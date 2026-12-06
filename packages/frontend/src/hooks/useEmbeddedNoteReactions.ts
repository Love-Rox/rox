/**
 * Embedded note reactions hook.
 *
 * Tracks reaction counts for a note embedded in a note card (the renoted /
 * quoted note or the reply preview). Counts start from the reaction data the
 * API includes on the embedded note and follow realtime updates delivered
 * through its props. `load` fetches counts individually only when the API did
 * not include them, or for remote notes (see getReactionFetchPlan).
 *
 * @module hooks/useEmbeddedNoteReactions
 */

import { useState, useEffect, useRef, useCallback } from "react";
import type { Note } from "../lib/types/note";
import { getReactionCountsWithEmojis } from "../lib/api/reactions";
import { getReactionFetchPlan } from "../lib/utils/noteReactions";

/**
 * Hook to manage reactions shown on an embedded note.
 *
 * @param embeddedNote - The embedded note, or undefined when there is none
 * @returns Current reaction counts and custom emoji URLs, and a `load` function
 * that fetches counts from the API at most once, when still needed
 *
 * @example
 * ```tsx
 * const renoteReactions = useEmbeddedNoteReactions(note.renote);
 * // later, when the card is visible:
 * renoteReactions.load();
 * ```
 */
export function useEmbeddedNoteReactions(embeddedNote: Note | undefined) {
  const [reactions, setReactions] = useState<Record<string, number>>(embeddedNote?.reactions || {});
  const [reactionEmojis, setReactionEmojis] = useState<Record<string, string>>(
    embeddedNote?.reactionEmojis || {},
  );
  const hasLoaded = useRef(false);

  const embeddedId = embeddedNote?.id;
  const embeddedHost = embeddedNote?.user.host;
  // Decided from the initial props only; realtime updates may add `reactions` later
  const [hasIncludedReactions] = useState(() => embeddedNote?.reactions !== undefined);

  // Sync from props when they change (e.g., realtime stream updates)
  useEffect(() => {
    if (embeddedNote?.reactions) {
      setReactions(embeddedNote.reactions);
    }
  }, [embeddedNote?.reactions]);

  useEffect(() => {
    if (embeddedNote?.reactionEmojis) {
      setReactionEmojis(embeddedNote.reactionEmojis);
    }
  }, [embeddedNote?.reactionEmojis]);

  const load = useCallback(async () => {
    if (hasLoaded.current || !embeddedId) return;
    hasLoaded.current = true;

    const { fetchCounts } = getReactionFetchPlan({
      hasIncludedReactions,
      hasIncludedMyReactions: true,
      isRemoteNote: Boolean(embeddedHost),
      isSignedIn: false, // the viewer's reactions are not shown on embedded notes
    });
    if (!fetchCounts) return;

    try {
      // For remote notes, fetch reactions from the remote server
      const reactionData = await getReactionCountsWithEmojis(embeddedId, Boolean(embeddedHost));
      if (Object.keys(reactionData.counts).length > 0) {
        setReactions(reactionData.counts);
      }
      if (Object.keys(reactionData.emojis).length > 0) {
        setReactionEmojis(reactionData.emojis);
      }
    } catch (error) {
      console.error("Failed to load embedded note reactions:", error);
    }
  }, [embeddedId, embeddedHost, hasIncludedReactions]);

  return { reactions, reactionEmojis, load };
}
