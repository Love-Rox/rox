/**
 * Embedded note reactions hook.
 *
 * Tracks reaction counts for a note embedded in a note card (the renoted /
 * quoted note or the reply preview). Counts start from the embedded note's
 * props, follow realtime updates delivered through those props, and can be
 * lazily fetched once when the card becomes visible.
 *
 * @module hooks/useEmbeddedNoteReactions
 */

import { useState, useEffect, useRef, useCallback } from "react";
import type { Note } from "../lib/types/note";
import { getReactionCountsWithEmojis } from "../lib/api/reactions";

/**
 * Hook to manage reactions shown on an embedded note.
 *
 * @param embeddedNote - The embedded note, or undefined when there is none
 * @returns Current reaction counts and custom emoji URLs, and a `load` function
 * that fetches counts from the API once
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
  }, [embeddedId, embeddedHost]);

  return { reactions, reactionEmojis, load };
}
