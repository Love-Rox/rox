/**
 * PostgresNoteRepository.getConversationPartners Unit Tests
 *
 * Guards against reintroducing the debug query that logged DM text snippets
 * at info level on every DM list fetch.
 */

import { describe, test, expect, mock, spyOn } from "bun:test";
import { PostgresNoteRepository } from "../../repositories/pg/PostgresNoteRepository.js";
import type { Database } from "../../db/index.js";
import { logger } from "../../lib/logger.js";

describe("PostgresNoteRepository.getConversationPartners", () => {
  const createdAt = new Date("2026-12-01T00:00:00Z");
  const row = {
    partner_id: "partner1",
    partner_username: "alice",
    partner_display_name: "Alice",
    partner_avatar_url: null,
    partner_host: null,
    partner_profile_emojis: [],
    last_note_id: "note1",
    last_note_text: "secret message",
    last_note_created_at: createdAt,
  };

  test("runs a single query and does not log DM content", async () => {
    const execute = mock(async () => ({ rows: [row] }));
    const db = { execute } as unknown as Database;
    const infoSpy = spyOn(logger, "info");
    const debugSpy = spyOn(logger, "debug");

    try {
      const repo = new PostgresNoteRepository(db);
      const partners = await repo.getConversationPartners("me", 20);

      expect(execute).toHaveBeenCalledTimes(1);
      expect(infoSpy).not.toHaveBeenCalled();
      expect(debugSpy).not.toHaveBeenCalled();
      expect(partners).toHaveLength(1);
      expect(partners[0]).toMatchObject({
        partnerId: "partner1",
        partnerUsername: "alice",
        lastNoteId: "note1",
        lastNoteText: "secret message",
      });
    } finally {
      infoSpy.mockRestore();
      debugSpy.mockRestore();
    }
  });
});
