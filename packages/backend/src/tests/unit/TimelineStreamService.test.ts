/**
 * TimelineStreamService Unit Tests
 *
 * Covers the global timeline channel and how it relates to the local channel.
 */

import { describe, test, expect, afterEach } from "bun:test";
import { getTimelineStreamService, type TimelineEvent } from "../../services/TimelineStreamService";

describe("TimelineStreamService global channel", () => {
  const service = getTimelineStreamService();
  const cleanups: Array<() => void> = [];

  const collect = (subscribe: (cb: (e: TimelineEvent) => void) => () => void) => {
    const events: TimelineEvent[] = [];
    cleanups.push(subscribe((e) => events.push(e)));
    return events;
  };

  afterEach(() => {
    while (cleanups.length > 0) cleanups.pop()!();
  });

  test("global subscribers receive notes pushed to the global timeline", () => {
    const events = collect((cb) => service.subscribeGlobal(cb));

    service.pushToGlobalTimeline({ id: "remote-note" });

    expect(events).toEqual([{ type: "note", data: { id: "remote-note" } }]);
  });

  test("local and global pushes stay on their own channels", () => {
    const local = collect((cb) => service.subscribeLocal(cb));
    const global = collect((cb) => service.subscribeGlobal(cb));

    service.pushToLocalTimeline({ id: "local-note" });
    service.pushToGlobalTimeline({ id: "remote-note" });

    expect(local.map((e) => (e.data as { id: string }).id)).toEqual(["local-note"]);
    expect(global.map((e) => (e.data as { id: string }).id)).toEqual(["remote-note"]);
  });

  test("deletion and reaction events reach global subscribers", () => {
    const events = collect((cb) => service.subscribeGlobal(cb));

    service.pushNoteDeleted("n1", []);
    service.pushNoteReacted(
      "n2",
      { authorId: null, visibility: "public", localOnly: false },
      "👍",
      "add",
      { "👍": 1 },
      {},
    );

    expect(events.map((e) => e.type)).toEqual(["noteDeleted", "noteReacted"]);
  });

  test("tracks global connections in metrics", () => {
    const before = service.getMetrics().globalTimelineConnections;
    const unsubscribe = service.subscribeGlobal(() => {});

    expect(service.getMetrics().globalTimelineConnections).toBe(before + 1);

    unsubscribe();
    expect(service.getMetrics().globalTimelineConnections).toBe(before);
  });
});

describe("TimelineStreamService reaction event scoping", () => {
  const service = getTimelineStreamService();
  const cleanups: Array<() => void> = [];

  const collect = (subscribe: (cb: (e: TimelineEvent) => void) => () => void) => {
    const events: TimelineEvent[] = [];
    cleanups.push(subscribe((e) => events.push(e)));
    return events;
  };

  afterEach(() => {
    while (cleanups.length > 0) cleanups.pop()!();
  });

  const react = (audience: Parameters<typeof service.pushNoteReacted>[1]) =>
    service.pushNoteReacted("note-x", audience, "👍", "add", { "👍": 1 }, {});

  test.each(["followers", "specified"])(
    "%s notes are not sent to anonymous local/global subscribers",
    (visibility) => {
      const local = collect((cb) => service.subscribeLocal(cb));
      const global = collect((cb) => service.subscribeGlobal(cb));

      react({ authorId: "author", visibility, localOnly: false });

      expect(local).toEqual([]);
      expect(global).toEqual([]);
    },
  );

  test.each(["public", "home"])(
    "%s notes reach anonymous local and global subscribers",
    (visibility) => {
      const local = collect((cb) => service.subscribeLocal(cb));
      const global = collect((cb) => service.subscribeGlobal(cb));

      react({ authorId: "author", visibility, localOnly: false });

      expect(local).toHaveLength(1);
      expect(global).toHaveLength(1);
    },
  );

  test("home local-only notes reach local but not global subscribers", () => {
    const local = collect((cb) => service.subscribeLocal(cb));
    const global = collect((cb) => service.subscribeGlobal(cb));

    react({ authorId: "author", visibility: "home", localOnly: true });

    expect(local).toHaveLength(1);
    expect(global).toEqual([]);
  });

  test("public local-only notes reach local but not global subscribers", () => {
    const local = collect((cb) => service.subscribeLocal(cb));
    const global = collect((cb) => service.subscribeGlobal(cb));

    react({ authorId: "author", visibility: "public", localOnly: true });

    expect(local).toHaveLength(1);
    expect(global).toEqual([]);
  });

  test("private note events reach only the author and allowed users", () => {
    const author = collect((cb) => service.subscribeHome("author", cb));
    const allowed = collect((cb) => service.subscribeSocial("allowed", cb));
    const stranger = collect((cb) => service.subscribeHome("stranger", cb));

    react({
      authorId: "author",
      visibility: "specified",
      localOnly: false,
      allowedUserIds: new Set(["allowed"]),
    });

    expect(author).toHaveLength(1);
    expect(allowed).toHaveLength(1);
    expect(stranger).toEqual([]);
  });

  test("public and home note events reach every connected user", () => {
    const stranger = collect((cb) => service.subscribeHome("stranger", cb));

    react({ authorId: "author", visibility: "public", localOnly: false });
    react({ authorId: "author", visibility: "home", localOnly: false });

    expect(stranger).toHaveLength(2);
  });

  test("getConnectedUserIds lists unique home/social users", () => {
    collect((cb) => service.subscribeHome("u1", cb));
    collect((cb) => service.subscribeSocial("u1", cb));
    collect((cb) => service.subscribeSocial("u2", cb));

    expect(service.getConnectedUserIds().sort()).toEqual(["u1", "u2"]);
  });
});
