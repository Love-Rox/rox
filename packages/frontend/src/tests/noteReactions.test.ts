/**
 * Tests for applyNoteReactionUpdate.
 */

import { describe, test, expect } from "bun:test";
import { applyNoteReactionUpdate, getReactionFetchPlan } from "../lib/utils/noteReactions";
import type { Note } from "../lib/types/note";

function makeNote(id: string, extra: Partial<Note> = {}): Note {
  return {
    id,
    user: { id: `user-${id}`, username: `user${id}`, name: `User ${id}` },
    createdAt: "2026-12-06T00:00:00.000Z",
    updatedAt: "2026-12-06T00:00:00.000Z",
    ...extra,
  } as Note;
}

const update = {
  noteId: "target",
  counts: { "👍": 2, ":blob:": 1 },
  emojis: { ":blob:": "https://example.com/blob.png" },
};

describe("applyNoteReactionUpdate", () => {
  test("updates the note itself when its ID matches", () => {
    const note = makeNote("target", { reactions: { "👍": 1 } });
    const result = applyNoteReactionUpdate(note, update);

    expect(result).not.toBe(note);
    expect(result.reactions).toEqual(update.counts);
    expect(result.reactionEmojis).toEqual(update.emojis);
  });

  test("updates the embedded renote when its ID matches", () => {
    const renote = makeNote("target");
    const note = makeNote("wrapper", { renote, reactions: { "🎉": 3 } });
    const result = applyNoteReactionUpdate(note, update);

    expect(result.renote?.reactions).toEqual(update.counts);
    expect(result.renote?.reactionEmojis).toEqual(update.emojis);
    // Wrapper's own reactions are untouched
    expect(result.reactions).toEqual({ "🎉": 3 });
    expect(result.reply).toBeUndefined();
  });

  test("updates the embedded reply when its ID matches", () => {
    const reply = makeNote("target");
    const note = makeNote("child", { reply });
    const result = applyNoteReactionUpdate(note, update);

    expect(result.reply?.reactions).toEqual(update.counts);
    expect(result.reply?.reactionEmojis).toEqual(update.emojis);
    expect(result.reactions).toBeUndefined();
  });

  test("returns the same reference when nothing matches", () => {
    const note = makeNote("other", { renote: makeNote("x"), reply: makeNote("y") });

    expect(applyNoteReactionUpdate(note, update)).toBe(note);
  });

  test("does not mutate the original note", () => {
    const renote = makeNote("target", { reactions: { "👍": 1 } });
    const note = makeNote("wrapper", { renote });
    applyNoteReactionUpdate(note, update);

    expect(note.renote).toBe(renote);
    expect(renote.reactions).toEqual({ "👍": 1 });
  });
});

describe("getReactionFetchPlan", () => {
  test("included local note needs no individual requests", () => {
    expect(
      getReactionFetchPlan({ hasIncludedReactions: true, isRemoteNote: false, isSignedIn: true }),
    ).toEqual({ fetchCounts: false, fetchMyReactions: false });
  });

  test("included remote note still fetches counts but not my reactions", () => {
    expect(
      getReactionFetchPlan({ hasIncludedReactions: true, isRemoteNote: true, isSignedIn: true }),
    ).toEqual({ fetchCounts: true, fetchMyReactions: false });
  });

  test("note without included reactions falls back to fetching everything when signed in", () => {
    expect(
      getReactionFetchPlan({ hasIncludedReactions: false, isRemoteNote: false, isSignedIn: true }),
    ).toEqual({ fetchCounts: true, fetchMyReactions: true });
  });

  test("note without included reactions does not fetch my reactions when signed out", () => {
    expect(
      getReactionFetchPlan({ hasIncludedReactions: false, isRemoteNote: false, isSignedIn: false }),
    ).toEqual({ fetchCounts: true, fetchMyReactions: false });
  });
});
