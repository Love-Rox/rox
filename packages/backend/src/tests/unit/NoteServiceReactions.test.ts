/**
 * NoteService reaction hydration tests
 *
 * Verifies that timeline responses carry reaction data for parent notes and
 * embedded renote/reply notes, resolved with a constant number of queries per
 * page, that per-viewer data is never cached, and that failures degrade
 * gracefully.
 */

import { describe, test, expect, mock } from "bun:test";
import type { Note } from "shared";
import { NoteService } from "../../services/NoteService";

type AnyNote = Note & {
  renote?: AnyNote;
  reply?: AnyNote;
  reactions?: Record<string, number>;
  reactionEmojis?: Record<string, string>;
  myReactions?: string[];
};

function makeNote(id: string, overrides: Partial<Note> = {}): Note {
  return {
    id,
    userId: "author",
    text: id,
    cw: null,
    visibility: "public",
    localOnly: false,
    replyId: null,
    renoteId: null,
    fileIds: [],
    mentions: [],
    emojis: [],
    tags: [],
    uri: null,
    repliesCount: 0,
    renoteCount: 0,
    isDeleted: false,
    deletedAt: null,
    deletedById: null,
    deletionReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

/**
 * Builds a page of `size` notes; every note quotes a distinct public note and
 * every other note also replies to one.
 */
function makePage(size: number) {
  const page: Note[] = [];
  const referenced = new Map<string, Note>();
  for (let i = 0; i < size; i++) {
    const quoted = makeNote(`quoted-${i}`);
    referenced.set(quoted.id, quoted);
    let replyId: string | null = null;
    if (i % 2 === 0) {
      const parent = makeNote(`parent-${i}`);
      referenced.set(parent.id, parent);
      replyId = parent.id;
    }
    page.push(makeNote(`note-${i}`, { renoteId: quoted.id, replyId }));
  }
  return { page, referenced };
}

function createService(opts: {
  page: Note[];
  referenced?: Map<string, Note>;
  reactionRepo?: Record<string, unknown> | null;
  cache?: { get: ReturnType<typeof mock>; set: ReturnType<typeof mock> };
}) {
  const noteRepo = {
    getTimeline: mock(() => Promise.resolve(opts.page)),
    getLocalTimeline: mock(() => Promise.resolve(opts.page)),
    findById: mock((id: string) => Promise.resolve(opts.referenced?.get(id) ?? null)),
  };
  const reactionRepo =
    opts.reactionRepo === undefined
      ? {
          countWithEmojisByNoteIds: mock((ids: string[]) =>
            Promise.resolve(
              new Map(
                ids.map((id) => [
                  id,
                  { counts: { "👍": 2, ":wave:": 1 }, emojis: { ":wave:": `https://e/${id}.png` } },
                ]),
              ),
            ),
          ),
          findReactionsByUserAndNoteIds: mock((_userId: string, ids: string[]) =>
            Promise.resolve(
              new Map(ids.filter((id) => id.startsWith("note-")).map((id) => [id, ["👍"]])),
            ),
          ),
        }
      : opts.reactionRepo;
  const cacheService = opts.cache
    ? { isAvailable: () => true, get: opts.cache.get, set: opts.cache.set }
    : undefined;

  const service = new NoteService(
    noteRepo as any,
    { findByIds: mock(() => Promise.resolve([])) } as any,
    {
      findByFollowerId: mock(() => Promise.resolve([])),
      exists: mock(() => Promise.resolve(false)),
    } as any,
    {
      findById: mock((id: string) =>
        Promise.resolve({
          id,
          username: id,
          displayName: null,
          avatarUrl: null,
          host: null,
          profileEmojis: [],
        }),
      ),
    } as any,
    {} as any,
    cacheService as any,
    undefined,
    undefined,
    undefined,
    (reactionRepo ?? undefined) as any,
  );
  return { service, reactionRepo: reactionRepo as any, noteRepo };
}

describe("NoteService reaction hydration", () => {
  test("uses one aggregate query and one viewer query per page, regardless of page size", async () => {
    for (const size of [1, 5, 20]) {
      const { page, referenced } = makePage(size);
      const { service, reactionRepo } = createService({ page, referenced });

      const result = (await service.getHomeTimeline("viewer", { limit: size })) as AnyNote[];

      expect(reactionRepo.countWithEmojisByNoteIds).toHaveBeenCalledTimes(1);
      expect(reactionRepo.findReactionsByUserAndNoteIds).toHaveBeenCalledTimes(1);

      // Parents and embedded notes are resolved together
      const requestedIds = new Set(reactionRepo.countWithEmojisByNoteIds.mock.calls[0][0]);
      expect(requestedIds.size).toBe(size + referenced.size);
      expect(result).toHaveLength(size);
    }
  });

  test("attaches reactions, emoji URLs and myReactions to parents and embedded notes", async () => {
    const { page, referenced } = makePage(2);
    const { service } = createService({ page, referenced });

    const [first] = (await service.getHomeTimeline("viewer", {})) as AnyNote[];

    expect(first!.reactions).toEqual({ "👍": 2, ":wave:": 1 });
    expect(first!.reactionEmojis).toEqual({ ":wave:": "https://e/note-0.png" });
    expect(first!.myReactions).toEqual(["👍"]);
    expect(first!.renote!.reactions).toEqual({ "👍": 2, ":wave:": 1 });
    expect(first!.renote!.reactionEmojis).toEqual({ ":wave:": "https://e/quoted-0.png" });
    expect(first!.renote!.myReactions).toEqual([]);
    expect(first!.reply!.reactionEmojis).toEqual({ ":wave:": "https://e/parent-0.png" });
  });

  test("anonymous viewers get counts but no myReactions and no viewer query", async () => {
    const { page, referenced } = makePage(3);
    const { service, reactionRepo } = createService({ page, referenced });

    const result = (await service.getLocalTimeline({ viewerId: null })) as AnyNote[];

    expect(reactionRepo.findReactionsByUserAndNoteIds).not.toHaveBeenCalled();
    expect(result[0]!.reactions).toBeDefined();
    expect("myReactions" in result[0]!).toBe(false);
  });

  test("notes without reactions get empty objects", async () => {
    const { service } = createService({
      page: [makeNote("lonely")],
      reactionRepo: {
        countWithEmojisByNoteIds: mock(() => Promise.resolve(new Map())),
        findReactionsByUserAndNoteIds: mock(() => Promise.resolve(new Map())),
      },
    });

    const [note] = (await service.getHomeTimeline("viewer", {})) as AnyNote[];
    expect(note!.reactions).toEqual({});
    expect(note!.reactionEmojis).toEqual({});
    expect(note!.myReactions).toEqual([]);
  });

  test("cached first page stores notes without reaction data and hydrates per request", async () => {
    const { page, referenced } = makePage(2);
    let stored: AnyNote[] | null = null;
    const cache = {
      get: mock(() => Promise.resolve(stored)),
      set: mock((_key: string, value: AnyNote[]) => {
        stored = value;
        return Promise.resolve();
      }),
    };
    const { service, reactionRepo } = createService({ page, referenced, cache });

    await service.getLocalTimeline({ viewerId: "viewer" });
    expect(stored).not.toBeNull();
    expect("reactions" in stored![0]!).toBe(false);
    expect("myReactions" in stored![0]!).toBe(false);

    // Cache hit still gets fresh, per-viewer reaction data
    const fromCache = (await service.getLocalTimeline({ viewerId: "viewer" })) as AnyNote[];
    expect(fromCache[0]!.myReactions).toEqual(["👍"]);
    expect(reactionRepo.countWithEmojisByNoteIds).toHaveBeenCalledTimes(2);
  });

  test("returns notes unchanged when the reaction lookup fails", async () => {
    const { page, referenced } = makePage(2);
    const { service } = createService({
      page,
      referenced,
      reactionRepo: {
        countWithEmojisByNoteIds: mock(() => Promise.reject(new Error("db down"))),
        findReactionsByUserAndNoteIds: mock(() => Promise.resolve(new Map())),
      },
    });

    const result = (await service.getHomeTimeline("viewer", {})) as AnyNote[];
    expect(result).toHaveLength(2);
    expect(result[0]!.reactions).toBeUndefined();
  });

  test("without a reaction repository, responses are unchanged (backwards compatible)", async () => {
    const { page, referenced } = makePage(1);
    const { service } = createService({ page, referenced, reactionRepo: null });

    const [note] = (await service.getHomeTimeline("viewer", {})) as AnyNote[];
    expect(note!.reactions).toBeUndefined();
  });
});
