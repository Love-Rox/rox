/**
 * SQLite Note Repository
 *
 * SQLite/D1 implementation of the INoteRepository interface.
 *
 * @module repositories/sqlite/SqliteNoteRepository
 */

import { eq, and, desc, lt, gt, inArray, isNull, sql, or, exists, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { follows, notes, users } from "../../db/schema/sqlite.js";
import type * as sqliteSchema from "../../db/schema/sqlite.js";
import type {
  INoteRepository,
  NoteCreateInput,
  NoteVisibilityFilter,
  TimelineOptions,
} from "../../interfaces/repositories/INoteRepository.js";
import type { Note } from "shared";

type SqliteDatabase = BunSQLiteDatabase<typeof sqliteSchema>;

/**
 * SQLite implementation of note repository
 */
export class SqliteNoteRepository implements INoteRepository {
  constructor(private db: SqliteDatabase) {}

  /**
   * Build a viewer-aware visibility condition (Misskey semantics).
   *
   * - public / home: visible to anyone
   * - followers: author, followers of the author, mentioned users,
   *   or the author of the replied-to note
   * - specified: author or recipients (stored in `mentions`)
   *
   * @param filter - Viewer filter; `viewerId: null` means unauthenticated
   * @returns SQL condition restricting notes to those visible to the viewer
   */
  private buildVisibilityCondition(filter: NoteVisibilityFilter): SQL {
    const publicCondition = inArray(notes.visibility, ["public", "home"]);
    const viewerId = filter.viewerId;
    if (!viewerId) {
      return publicCondition;
    }

    const isMentioned = sql`EXISTS (SELECT 1 FROM json_each(${notes.mentions}) WHERE json_each.value = ${viewerId})`;
    const replyParent = alias(notes, "visibility_reply_parent");

    return or(
      publicCondition,
      eq(notes.userId, viewerId),
      and(
        eq(notes.visibility, "followers"),
        or(
          exists(
            this.db
              .select({ one: sql`1` })
              .from(follows)
              .where(and(eq(follows.followerId, viewerId), eq(follows.followeeId, notes.userId))),
          ),
          isMentioned,
          exists(
            this.db
              .select({ one: sql`1` })
              .from(replyParent)
              .where(and(eq(replyParent.id, notes.replyId), eq(replyParent.userId, viewerId))),
          ),
        ),
      ),
      and(eq(notes.visibility, "specified"), isMentioned),
    )!;
  }

  /**
   * Maps a joined note+user result to a Note object with embedded user
   */
  private mapNoteWithUser(result: {
    notes: typeof notes.$inferSelect;
    users: typeof users.$inferSelect;
  }): Note {
    return {
      ...result.notes,
      user: {
        id: result.users.id,
        username: result.users.username,
        name: result.users.displayName || result.users.username,
        displayName: result.users.displayName,
        avatarUrl: result.users.avatarUrl,
        host: result.users.host,
        profileEmojis: result.users.profileEmojis,
      },
    } as Note;
  }

  async create(note: NoteCreateInput): Promise<Note> {
    const now = new Date();
    this.db
      .insert(notes)
      .values({
        ...note,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    // SQLite doesn't support RETURNING, fetch the inserted record
    const [result] = this.db.select().from(notes).where(eq(notes.id, note.id)).limit(1).all();

    if (!result) {
      throw new Error("Failed to create note");
    }

    return result as Note;
  }

  async findById(id: string): Promise<Note | null> {
    const [result] = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(eq(notes.id, id))
      .limit(1)
      .all();

    return result ? this.mapNoteWithUser(result) : null;
  }

  async findByUri(uri: string): Promise<Note | null> {
    const [result] = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(eq(notes.uri, uri))
      .limit(1)
      .all();

    return result ? this.mapNoteWithUser(result) : null;
  }

  async getLocalTimeline(options: TimelineOptions): Promise<Note[]> {
    const { limit = 20, sinceId, untilId } = options;

    const conditions = [
      isNull(users.host),
      eq(notes.visibility, "public"),
      eq(notes.localOnly, false),
      eq(notes.isDeleted, false),
    ];

    if (sinceId) {
      conditions.push(gt(notes.id, sinceId));
    }

    if (untilId) {
      conditions.push(lt(notes.id, untilId));
    }

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async getTimeline(options: TimelineOptions & { userIds: string[] }): Promise<Note[]> {
    const { limit = 20, sinceId, untilId, userIds } = options;

    if (userIds.length === 0) {
      return [];
    }

    const conditions = [inArray(notes.userId, userIds), eq(notes.isDeleted, false)];

    if (options.visibleTo) {
      conditions.push(this.buildVisibilityCondition(options.visibleTo));
    }

    if (sinceId) {
      conditions.push(gt(notes.id, sinceId));
    }

    if (untilId) {
      conditions.push(lt(notes.id, untilId));
    }

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async getSocialTimeline(options: TimelineOptions & { userIds?: string[] }): Promise<Note[]> {
    const { limit = 20, sinceId, untilId, userIds = [] } = options;

    const conditions = [eq(notes.isDeleted, false)];

    const localConditions = [
      isNull(users.host),
      eq(notes.visibility, "public"),
      eq(notes.localOnly, false),
    ];

    if (userIds.length > 0) {
      conditions.push(or(and(...localConditions), inArray(notes.userId, userIds))!);
    } else {
      conditions.push(...localConditions);
    }

    if (options.visibleTo) {
      conditions.push(this.buildVisibilityCondition(options.visibleTo));
    }

    if (sinceId) {
      conditions.push(gt(notes.id, sinceId));
    }

    if (untilId) {
      conditions.push(lt(notes.id, untilId));
    }

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async getGlobalTimeline(options: TimelineOptions): Promise<Note[]> {
    const { limit = 20, sinceId, untilId } = options;

    const conditions = [
      eq(notes.visibility, "public"),
      eq(notes.localOnly, false),
      eq(notes.isDeleted, false),
    ];

    if (sinceId) {
      conditions.push(gt(notes.id, sinceId));
    }

    if (untilId) {
      conditions.push(lt(notes.id, untilId));
    }

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async findByUserId(userId: string, options: TimelineOptions): Promise<Note[]> {
    const { limit = 20, sinceId, untilId } = options;

    const conditions = [eq(notes.userId, userId), eq(notes.isDeleted, false)];

    if (options.visibleTo) {
      conditions.push(this.buildVisibilityCondition(options.visibleTo));
    }

    if (sinceId) {
      conditions.push(gt(notes.id, sinceId));
    }

    if (untilId) {
      conditions.push(lt(notes.id, untilId));
    }

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async findReplies(noteId: string, options: TimelineOptions): Promise<Note[]> {
    const { limit = 20, sinceId, untilId } = options;

    const conditions = [eq(notes.replyId, noteId), eq(notes.isDeleted, false)];

    if (options.visibleTo) {
      conditions.push(this.buildVisibilityCondition(options.visibleTo));
    }

    if (sinceId) {
      conditions.push(gt(notes.id, sinceId));
    }

    if (untilId) {
      conditions.push(lt(notes.id, untilId));
    }

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async findRenotes(noteId: string, options: TimelineOptions): Promise<Note[]> {
    const { limit = 20, sinceId, untilId } = options;

    const conditions = [eq(notes.renoteId, noteId), eq(notes.isDeleted, false)];

    if (options.visibleTo) {
      conditions.push(this.buildVisibilityCondition(options.visibleTo));
    }

    if (sinceId) {
      conditions.push(gt(notes.id, sinceId));
    }

    if (untilId) {
      conditions.push(lt(notes.id, untilId));
    }

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async update(id: string, data: Partial<Omit<Note, "id" | "createdAt">>): Promise<Note> {
    this.db
      .update(notes)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(notes.id, id))
      .run();

    // Fetch the updated record
    const [result] = this.db.select().from(notes).where(eq(notes.id, id)).limit(1).all();

    if (!result) {
      throw new Error("Note not found");
    }

    return result as Note;
  }

  async delete(id: string): Promise<void> {
    this.db.delete(notes).where(eq(notes.id, id)).run();
  }

  async count(localOnly = false): Promise<number> {
    if (localOnly) {
      const [result] = this.db
        .select({ count: sql<number>`COUNT(*)` })
        .from(notes)
        .innerJoin(users, eq(notes.userId, users.id))
        .where(and(isNull(users.host), eq(notes.isDeleted, false)))
        .all();

      return result?.count ?? 0;
    }

    const [result] = this.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(notes)
      .where(eq(notes.isDeleted, false))
      .all();

    return result?.count ?? 0;
  }

  async countByUserId(userId: string): Promise<number> {
    const [result] = this.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.isDeleted, false)))
      .all();

    return result?.count ?? 0;
  }

  async incrementRepliesCount(noteId: string): Promise<void> {
    this.db
      .update(notes)
      .set({ repliesCount: sql`${notes.repliesCount} + 1` })
      .where(eq(notes.id, noteId))
      .run();
  }

  async decrementRepliesCount(noteId: string): Promise<void> {
    this.db
      .update(notes)
      .set({ repliesCount: sql`MAX(${notes.repliesCount} - 1, 0)` })
      .where(eq(notes.id, noteId))
      .run();
  }

  async incrementRenoteCount(noteId: string): Promise<void> {
    this.db
      .update(notes)
      .set({ renoteCount: sql`${notes.renoteCount} + 1` })
      .where(eq(notes.id, noteId))
      .run();
  }

  async decrementRenoteCount(noteId: string): Promise<void> {
    this.db
      .update(notes)
      .set({ renoteCount: sql`MAX(${notes.renoteCount} - 1, 0)` })
      .where(eq(notes.id, noteId))
      .run();
  }

  async softDelete(id: string, deletedById: string, reason?: string): Promise<Note | null> {
    this.db
      .update(notes)
      .set({
        isDeleted: true,
        deletedAt: new Date(),
        deletedById,
        deletionReason: reason ?? null,
        updatedAt: new Date(),
      })
      .where(eq(notes.id, id))
      .run();

    // Fetch the updated record
    const [result] = this.db.select().from(notes).where(eq(notes.id, id)).limit(1).all();

    return (result as Note) ?? null;
  }

  async restore(id: string): Promise<Note | null> {
    this.db
      .update(notes)
      .set({
        isDeleted: false,
        deletedAt: null,
        deletedById: null,
        deletionReason: null,
        updatedAt: new Date(),
      })
      .where(eq(notes.id, id))
      .run();

    // Fetch the updated record
    const [result] = this.db.select().from(notes).where(eq(notes.id, id)).limit(1).all();

    return (result as Note) ?? null;
  }

  async findDeletedNotes(options?: {
    limit?: number;
    offset?: number;
    deletedById?: string;
  }): Promise<Note[]> {
    const { limit = 100, offset = 0, deletedById } = options ?? {};

    const conditions = [eq(notes.isDeleted, true)];

    if (deletedById) {
      conditions.push(eq(notes.deletedById, deletedById));
    }

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.deletedAt))
      .limit(limit)
      .offset(offset)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  /**
   * SQL condition: the note's `mentions` JSON array contains the given user ID.
   *
   * @param userId - User ID to look for in `notes.mentions`
   * @returns SQL condition usable in a WHERE clause
   */
  private mentionsContain(userId: string): SQL {
    return sql`EXISTS (SELECT 1 FROM json_each(${notes.mentions}) WHERE json_each.value = ${userId})`;
  }

  /**
   * Applies `sinceId` / `untilId` pagination to a list of conditions.
   */
  private pushPagination(conditions: SQL[], options: TimelineOptions): void {
    if (options.sinceId) {
      conditions.push(gt(notes.id, options.sinceId));
    }

    if (options.untilId) {
      conditions.push(lt(notes.id, options.untilId));
    }
  }

  async findMentionsAndReplies(userId: string, options: TimelineOptions): Promise<Note[]> {
    const { limit = 20 } = options;
    const replyParent = alias(notes, "mention_reply_parent");

    const conditions: SQL[] = [
      eq(notes.isDeleted, false),
      // Exclude own notes
      sql`${notes.userId} != ${userId}`,
      // Either mentioned in the note OR the note is a reply to user's note
      or(
        this.mentionsContain(userId),
        exists(
          this.db
            .select({ one: sql`1` })
            .from(replyParent)
            .where(and(eq(replyParent.id, notes.replyId), eq(replyParent.userId, userId))),
        ),
      )!,
    ];

    if (options.visibleTo) {
      conditions.push(this.buildVisibilityCondition(options.visibleTo));
    }

    this.pushPagination(conditions, options);

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async findDirectMessages(userId: string, options: TimelineOptions): Promise<Note[]> {
    const { limit = 20 } = options;

    const conditions: SQL[] = [
      eq(notes.isDeleted, false),
      eq(notes.visibility, "specified"),
      // User is sender OR receiver (in mentions array)
      or(eq(notes.userId, userId), this.mentionsContain(userId))!,
    ];

    this.pushPagination(conditions, options);

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async findDirectMessageThread(
    userId: string,
    partnerId: string,
    options: TimelineOptions,
  ): Promise<Note[]> {
    const { limit = 50 } = options;

    const conditions: SQL[] = [
      eq(notes.isDeleted, false),
      eq(notes.visibility, "specified"),
      // Messages between user and partner (either direction)
      or(
        and(eq(notes.userId, userId), this.mentionsContain(partnerId)),
        and(eq(notes.userId, partnerId), this.mentionsContain(userId)),
      )!,
    ];

    this.pushPagination(conditions, options);

    const results = this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .all();

    return results.map((r) => this.mapNoteWithUser(r));
  }

  async getConversationPartners(
    userId: string,
    limit: number,
  ): Promise<
    Array<{
      partnerId: string;
      partnerUsername: string;
      partnerDisplayName: string | null;
      partnerAvatarUrl: string | null;
      partnerHost: string | null;
      partnerProfileEmojis: Array<{ name: string; url: string }> | null;
      lastNoteId: string;
      lastNoteText: string | null;
      lastNoteCreatedAt: Date;
    }>
  > {
    // Same semantics as the PostgreSQL implementation:
    // - When I send: user_id = me, partner is the first mention that isn't me
    // - When I receive: I'm in mentions, partner is the sender
    // DISTINCT ON is not available in SQLite, so pick the latest note per
    // partner with ROW_NUMBER() instead.
    const rows = this.db.all<{
      partner_id: string;
      partner_username: string;
      partner_display_name: string | null;
      partner_avatar_url: string | null;
      partner_host: string | null;
      partner_profile_emojis: string | null;
      last_note_id: string;
      last_note_text: string | null;
      last_note_created_at: number;
    }>(sql`
      WITH dm_conversations AS (
        SELECT
          n.id AS note_id,
          n.text AS note_text,
          n.created_at AS created_at,
          CASE
            WHEN n.user_id = ${userId} THEN
              (SELECT je.value FROM json_each(n.mentions) AS je WHERE je.value != ${userId} LIMIT 1)
            ELSE n.user_id
          END AS partner_id
        FROM notes n
        WHERE n.visibility = 'specified'
          AND n.is_deleted = 0
          AND (
            (n.user_id = ${userId} AND json_array_length(n.mentions) > 0)
            OR EXISTS (SELECT 1 FROM json_each(n.mentions) AS me WHERE me.value = ${userId})
          )
      ),
      latest_per_partner AS (
        SELECT
          partner_id,
          note_id,
          note_text,
          created_at,
          ROW_NUMBER() OVER (PARTITION BY partner_id ORDER BY created_at DESC, note_id DESC) AS rn
        FROM dm_conversations
        WHERE partner_id IS NOT NULL AND partner_id != '' AND partner_id != ${userId}
      )
      SELECT
        l.partner_id AS partner_id,
        u.username AS partner_username,
        u.display_name AS partner_display_name,
        u.avatar_url AS partner_avatar_url,
        u.host AS partner_host,
        u.profile_emojis AS partner_profile_emojis,
        l.note_id AS last_note_id,
        l.note_text AS last_note_text,
        l.created_at AS last_note_created_at
      FROM latest_per_partner l
      INNER JOIN users u ON u.id = l.partner_id
      WHERE l.rn = 1
      ORDER BY l.created_at DESC, l.note_id DESC
      LIMIT ${limit}
    `);

    return rows.map((row) => ({
      partnerId: row.partner_id,
      partnerUsername: row.partner_username,
      partnerDisplayName: row.partner_display_name,
      partnerAvatarUrl: row.partner_avatar_url,
      partnerHost: row.partner_host,
      partnerProfileEmojis: row.partner_profile_emojis
        ? (JSON.parse(row.partner_profile_emojis) as Array<{ name: string; url: string }>)
        : null,
      lastNoteId: row.last_note_id,
      lastNoteText: row.last_note_text,
      // Drizzle's `timestamp` mode stores seconds since the epoch
      lastNoteCreatedAt: new Date(row.last_note_created_at * 1000),
    }));
  }
}
