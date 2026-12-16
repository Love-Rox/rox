/**
 * MysqlNoteRepository.getConversationPartners Unit Tests
 *
 * Uses a stubbed database to check how raw rows are mapped, in particular
 * that `lastNoteCreatedAt` does not depend on the process time zone.
 * Query semantics are covered by real-database verification (MySQL / MariaDB).
 */

import { describe, test, expect, afterEach } from "bun:test";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { MysqlNoteRepository } from "../../repositories/mysql/MysqlNoteRepository.js";

const dialect = new MySqlDialect();

/**
 * Creates a repository whose `db.execute` returns the given rows and records
 * the rendered SQL text.
 */
function createRepo(rows: unknown[]) {
  const executed: string[] = [];
  const db = {
    execute: async (query: SQL) => {
      executed.push(dialect.sqlToQuery(query).sql);
      return [rows, []];
    },
  };
  return { repo: new MysqlNoteRepository(db as any), executed };
}

const row = {
  partner_id: "alice",
  partner_username: "alice",
  partner_display_name: "Alice",
  partner_avatar_url: null,
  partner_host: null,
  partner_profile_emojis: '[{"name":"wave","url":"https://example.com/wave.png"}]',
  last_note_id: "note-1",
  last_note_text: "hi",
  last_note_created_at: "2026-12-06T13:00:00.000000Z",
};

describe("MysqlNoteRepository.getConversationPartners", () => {
  const originalTz = process.env.TZ;

  afterEach(() => {
    process.env.TZ = originalTz;
  });

  test("formats created_at as UTC ISO-8601 in SQL", async () => {
    const { repo, executed } = createRepo([]);
    await repo.getConversationPartners("me", 10);
    expect(executed[0]).toContain("DATE_FORMAT(l.created_at, '%Y-%m-%dT%H:%i:%s.%fZ')");
  });

  test("returns the same instant regardless of the process time zone", async () => {
    for (const tz of ["UTC", "Asia/Tokyo", "America/Los_Angeles"]) {
      process.env.TZ = tz;
      const { repo } = createRepo([row]);
      const [partner] = await repo.getConversationPartners("me", 10);
      expect(partner!.lastNoteCreatedAt.toISOString()).toBe("2026-12-06T13:00:00.000Z");
    }
  });

  test("maps partner fields and parses profile emojis returned as text (MariaDB)", async () => {
    const { repo } = createRepo([row]);
    const [partner] = await repo.getConversationPartners("me", 10);
    expect(partner).toMatchObject({
      partnerId: "alice",
      partnerUsername: "alice",
      partnerDisplayName: "Alice",
      lastNoteId: "note-1",
      lastNoteText: "hi",
      partnerProfileEmojis: [{ name: "wave", url: "https://example.com/wave.png" }],
    });
  });
});
