/**
 * CreateHandler Unit Tests
 *
 * Tests the Create activity handler including:
 * - Note creation from remote servers
 * - Invalid object handling
 * - Unsupported object types
 */

import { describe, test, expect, beforeEach, afterEach, mock } from "bun:test";
import { CreateHandler } from "../../../services/ap/inbox/handlers/CreateHandler";
import type { Activity, HandlerContext } from "../../../services/ap/inbox/types";
import type { Context } from "hono";
import {
  getTimelineStreamService,
  type TimelineEvent,
} from "../../../services/TimelineStreamService";

describe("CreateHandler", () => {
  let handler: CreateHandler;
  let mockContext: HandlerContext;
  let mockRemoteNoteService: any;

  const createMockHonoContext = (): Partial<Context> => {
    const contextMap = new Map<string, any>();

    mockRemoteNoteService = {
      processNote: mock(() =>
        Promise.resolve({
          id: "note-123",
          uri: "https://remote.example.com/notes/1",
          text: "Hello from remote!",
        }),
      ),
    };

    contextMap.set("remoteNoteService", mockRemoteNoteService);

    return {
      get: (key: string) => contextMap.get(key),
    };
  };

  beforeEach(() => {
    handler = new CreateHandler();
    const honoContext = createMockHonoContext() as Context;

    mockContext = {
      c: honoContext,
      recipientId: "local-user-123",
      baseUrl: "http://localhost:3000",
    };
  });

  test("should have correct activity type", () => {
    expect(handler.activityType).toBe("Create");
  });

  test("should create note from valid Create Note activity", async () => {
    const activity: Activity = {
      "@context": "https://www.w3.org/ns/activitystreams",
      type: "Create",
      id: "https://remote.example.com/activities/create-1",
      actor: "https://remote.example.com/users/remoteuser",
      object: {
        type: "Note",
        id: "https://remote.example.com/notes/1",
        content: "<p>Hello from remote!</p>",
        attributedTo: "https://remote.example.com/users/remoteuser",
        published: "2025-01-01T00:00:00Z",
      },
    };

    const result = await handler.handle(activity, mockContext);

    expect(result.success).toBe(true);
    expect(result.message).toContain("Note created");
    expect(mockRemoteNoteService.processNote).toHaveBeenCalled();
  });

  test("should create note from valid Create Article activity", async () => {
    const activity: Activity = {
      "@context": "https://www.w3.org/ns/activitystreams",
      type: "Create",
      id: "https://remote.example.com/activities/create-2",
      actor: "https://remote.example.com/users/remoteuser",
      object: {
        type: "Article",
        id: "https://remote.example.com/articles/1",
        name: "My Article",
        content: "<p>Article content</p>",
        attributedTo: "https://remote.example.com/users/remoteuser",
        published: "2025-01-01T00:00:00Z",
      },
    };

    const result = await handler.handle(activity, mockContext);

    expect(result.success).toBe(true);
    expect(mockRemoteNoteService.processNote).toHaveBeenCalled();
  });

  test("should reject activity with missing object", async () => {
    const activity: Activity = {
      "@context": "https://www.w3.org/ns/activitystreams",
      type: "Create",
      id: "https://remote.example.com/activities/create-1",
      actor: "https://remote.example.com/users/remoteuser",
    };

    const result = await handler.handle(activity, mockContext);

    expect(result.success).toBe(false);
    expect(result.message).toContain("missing or invalid object");
  });

  test("should reject activity with non-object object field", async () => {
    const activity: Activity = {
      "@context": "https://www.w3.org/ns/activitystreams",
      type: "Create",
      id: "https://remote.example.com/activities/create-1",
      actor: "https://remote.example.com/users/remoteuser",
      object: "https://remote.example.com/notes/1",
    };

    const result = await handler.handle(activity, mockContext);

    expect(result.success).toBe(false);
    expect(result.message).toContain("missing or invalid object");
  });

  test("should skip unsupported object types", async () => {
    const activity: Activity = {
      "@context": "https://www.w3.org/ns/activitystreams",
      type: "Create",
      id: "https://remote.example.com/activities/create-1",
      actor: "https://remote.example.com/users/remoteuser",
      object: {
        type: "Image",
        id: "https://remote.example.com/images/1",
        url: "https://remote.example.com/images/1.jpg",
      },
    };

    const result = await handler.handle(activity, mockContext);

    expect(result.success).toBe(true);
    expect(result.message).toContain("Unsupported object type: Image");
    expect(mockRemoteNoteService.processNote).not.toHaveBeenCalled();
  });

  test("should handle note processing failure", async () => {
    mockRemoteNoteService.processNote = mock(() =>
      Promise.reject(new Error("Failed to process note")),
    );

    const activity: Activity = {
      "@context": "https://www.w3.org/ns/activitystreams",
      type: "Create",
      id: "https://remote.example.com/activities/create-1",
      actor: "https://remote.example.com/users/remoteuser",
      object: {
        type: "Note",
        id: "https://remote.example.com/notes/1",
        content: "<p>Hello</p>",
        attributedTo: "https://remote.example.com/users/remoteuser",
      },
    };

    const result = await handler.handle(activity, mockContext);

    expect(result.success).toBe(false);
    expect(result.message).toContain("Failed to handle Create activity");
  });
  describe("author/origin binding", () => {
    const baseActivity = (object: Record<string, unknown>): Activity => ({
      "@context": "https://www.w3.org/ns/activitystreams",
      type: "Create",
      id: "https://remote.example.com/activities/create-x",
      actor: "https://remote.example.com/users/remoteuser",
      object: { type: "Note", content: "<p>hi</p>", ...object },
    });

    test("should reject Create whose attributedTo differs from actor", async () => {
      const result = await handler.handle(
        baseActivity({
          id: "https://remote.example.com/notes/1",
          attributedTo: "https://remote.example.com/users/victim",
        }),
        mockContext,
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain("attributedTo does not match actor");
      expect(mockRemoteNoteService.processNote).not.toHaveBeenCalled();
    });

    test("should reject Create with missing attributedTo", async () => {
      const result = await handler.handle(
        baseActivity({ id: "https://remote.example.com/notes/1" }),
        mockContext,
      );

      expect(result.success).toBe(false);
      expect(mockRemoteNoteService.processNote).not.toHaveBeenCalled();
    });

    test("should accept attributedTo given as an object with matching id", async () => {
      const result = await handler.handle(
        baseActivity({
          id: "https://remote.example.com/notes/1",
          attributedTo: { id: "https://remote.example.com/users/remoteuser", type: "Person" },
        }),
        mockContext,
      );

      expect(result.success).toBe(true);
      expect(mockRemoteNoteService.processNote).toHaveBeenCalled();
    });

    test("should reject Create with a javascript: object id", async () => {
      const result = await handler.handle(
        baseActivity({
          id: "javascript:alert(1)",
          attributedTo: "https://remote.example.com/users/remoteuser",
        }),
        mockContext,
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain("object id origin does not match actor");
      expect(mockRemoteNoteService.processNote).not.toHaveBeenCalled();
    });

    test("should reject Create whose object id is on another origin", async () => {
      const result = await handler.handle(
        baseActivity({
          id: "https://victim.example.com/notes/1",
          attributedTo: "https://remote.example.com/users/remoteuser",
        }),
        mockContext,
      );

      expect(result.success).toBe(false);
      expect(mockRemoteNoteService.processNote).not.toHaveBeenCalled();
    });
  });
  describe("global timeline streaming", () => {
    const noteUri = "https://remote.example.com/notes/g1";
    const activity: Activity = {
      "@context": "https://www.w3.org/ns/activitystreams",
      type: "Create",
      id: "https://remote.example.com/activities/create-g1",
      actor: "https://remote.example.com/users/remoteuser",
      object: {
        type: "Note",
        id: noteUri,
        content: "<p>hi</p>",
        attributedTo: "https://remote.example.com/users/remoteuser",
      },
    };

    let globalEvents: TimelineEvent[];
    let unsubscribe: () => void;

    const setup = (opts: {
      visibility?: string;
      localOnly?: boolean;
      authorHost?: string | null;
      existing?: boolean;
      renoteId?: string;
      replyId?: string;
      referenced?: Record<string, { userId: string; visibility: string; fileIds?: string[] }>;
    }) => {
      const map = new Map<string, any>();
      map.set("remoteNoteService", {
        processNote: mock(() =>
          Promise.resolve({
            id: "note-g1",
            uri: noteUri,
            userId: "remote-user-1",
            visibility: opts.visibility ?? "public",
            localOnly: opts.localOnly ?? false,
            fileIds: ["file-1"],
            renoteId: opts.renoteId ?? null,
            replyId: opts.replyId ?? null,
          }),
        ),
      });
      map.set("noteRepository", {
        findByUri: mock(() => Promise.resolve(opts.existing ? { id: "note-g1" } : null)),
        findById: mock((id: string) => {
          const ref = opts.referenced?.[id];
          return Promise.resolve(ref ? { id, fileIds: [], ...ref } : null);
        }),
      });
      map.set("userRepository", {
        findById: mock((id: string) =>
          Promise.resolve(
            id === "remote-user-1"
              ? {
                  id: "remote-user-1",
                  username: "remoteuser",
                  displayName: "Remote",
                  avatarUrl: null,
                  host: opts.authorHost === undefined ? "remote.example.com" : opts.authorHost,
                  profileEmojis: [],
                }
              : {
                  id,
                  username: id,
                  displayName: null,
                  avatarUrl: null,
                  host: null,
                  profileEmojis: [],
                },
          ),
        ),
      });
      map.set("followRepository", { findByFolloweeId: mock(() => Promise.resolve([])) });
      map.set("reactionRepository", {
        countWithEmojisByNoteIds: mock((ids: string[]) =>
          Promise.resolve(
            new Map(
              ids
                .filter((id) => id !== "note-g1")
                .map((id) => [
                  id,
                  { counts: { ":wave:": 3 }, emojis: { ":wave:": `https://e/${id}.png` } },
                ]),
            ),
          ),
        ),
      });
      map.set("driveFileRepository", {
        findByIds: mock(() =>
          Promise.resolve([
            { id: "file-1", url: "https://remote.example.com/a.png", type: "image/png" },
          ]),
        ),
      });
      mockContext = {
        c: { get: (key: string) => map.get(key) } as unknown as Context,
        recipientId: "local-user-123",
        baseUrl: "http://localhost:3000",
      };
    };

    beforeEach(() => {
      globalEvents = [];
      unsubscribe = getTimelineStreamService().subscribeGlobal((e) => globalEvents.push(e));
    });

    afterEach(() => unsubscribe());

    test("streams a new public remote note with user and files", async () => {
      setup({});
      const result = await handler.handle(activity, mockContext);

      expect(result.success).toBe(true);
      expect(globalEvents).toHaveLength(1);
      const data = globalEvents[0]!.data as any;
      expect(data.id).toBe("note-g1");
      expect(data.user.host).toBe("remote.example.com");
      expect(data.files.map((f: any) => f.id)).toEqual(["file-1"]);
    });

    test("does not stream a note that was already stored", async () => {
      setup({ existing: true });
      await handler.handle(activity, mockContext);
      expect(globalEvents).toHaveLength(0);
    });

    test("does not stream non-public notes", async () => {
      setup({ visibility: "home" });
      await handler.handle(activity, mockContext);
      expect(globalEvents).toHaveLength(0);
    });

    test("does not stream notes by local users", async () => {
      setup({ authorHost: null });
      await handler.handle(activity, mockContext);
      expect(globalEvents).toHaveLength(0);
    });

    test("embeds a public renoted note so streamed quotes render", async () => {
      setup({
        renoteId: "quoted-1",
        referenced: {
          "quoted-1": { userId: "local-alice", visibility: "public", fileIds: ["file-1"] },
        },
      });
      await handler.handle(activity, mockContext);

      expect(globalEvents).toHaveLength(1);
      const data = globalEvents[0]!.data as any;
      expect(data.renote.id).toBe("quoted-1");
      expect(data.renote.user.username).toBe("local-alice");
      expect(data.renote.files.map((f: any) => f.id)).toEqual(["file-1"]);
    });

    test("embeds a public replied-to note", async () => {
      setup({
        replyId: "parent-1",
        referenced: { "parent-1": { userId: "local-bob", visibility: "home" } },
      });
      await handler.handle(activity, mockContext);

      const data = globalEvents[0]!.data as any;
      expect(data.reply.id).toBe("parent-1");
      expect(data.reply.user.username).toBe("local-bob");
    });

    test("does not embed referenced notes that are not publicly visible", async () => {
      setup({
        renoteId: "secret-1",
        replyId: "secret-2",
        referenced: {
          "secret-1": { userId: "local-alice", visibility: "followers" },
          "secret-2": { userId: "local-bob", visibility: "specified" },
        },
      });
      await handler.handle(activity, mockContext);

      expect(globalEvents).toHaveLength(1);
      const data = globalEvents[0]!.data as any;
      expect(data.renote).toBeUndefined();
      expect(data.reply).toBeUndefined();
      expect(data.renoteId).toBe("secret-1");
    });

    test("attaches reaction counts to the streamed note and embedded notes in one query", async () => {
      setup({
        renoteId: "quoted-1",
        referenced: { "quoted-1": { userId: "local-alice", visibility: "public" } },
      });
      await handler.handle(activity, mockContext);

      const data = globalEvents[0]!.data as any;
      // The new note itself has no reactions yet
      expect(data.reactions).toEqual({});
      expect(data.reactionEmojis).toEqual({});
      expect(data.renote.reactions).toEqual({ ":wave:": 3 });
      expect(data.renote.reactionEmojis).toEqual({ ":wave:": "https://e/quoted-1.png" });
      expect(data.myReactions).toBeUndefined();
    });

    test("still streams the note when the referenced note is missing", async () => {
      setup({ renoteId: "gone-1", referenced: {} });
      await handler.handle(activity, mockContext);

      expect(globalEvents).toHaveLength(1);
      expect((globalEvents[0]!.data as any).renote).toBeUndefined();
    });
  });
});
