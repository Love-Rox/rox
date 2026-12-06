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
    service.pushNoteReacted("n2", null, "👍", "add", { "👍": 1 }, {});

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
