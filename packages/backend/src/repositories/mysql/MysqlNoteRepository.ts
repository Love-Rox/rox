/**
 * MySQL Note Repository
 *
 * MySQL implementation of the INoteRepository interface.
 *
 * @module repositories/mysql/MysqlNoteRepository
 */

import { eq, and, or, isNull, inArray, desc, gt, lt, sql, exists, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { follows, notes, users } from "../../db/schema/mysql.js";
import type * as mysqlSchema from "../../db/schema/mysql.js";
import type {
  INoteRepository,
  NoteCreateInput,
  NoteVisibilityFilter,
  TimelineOptions,
} from "../../interfaces/repositories/INoteRepository.js";
import type { Note } from "shared";

type MysqlDatabase = MySql2Database<typeof mysqlSchema>;

export class MysqlNoteRepository implements INoteRepository {
  constructor(private db: MysqlDatabase) {}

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

    const isMentioned = sql`JSON_CONTAINS(${notes.mentions}, ${JSON.stringify(viewerId)})`;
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

  async create(note: NoteCreateInput): Promise<Note> {
    const now = new Date();
    await this.db.insert(notes).values({
      ...note,
      createdAt: now,
      updatedAt: now,
    });

    // MySQL doesn't support RETURNING, fetch the inserted record
    const [result] = await this.db.select().from(notes).where(eq(notes.id, note.id)).limit(1);

    if (!result) {
      throw new Error("Failed to create note");
    }

    return result as Note;
  }

  async findById(id: string): Promise<Note | null> {
    const [result] = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(eq(notes.id, id))
      .limit(1);

    if (!result) {
      return null;
    }

    return {
      ...result.notes,
      user: {
        id: result.users.id,
        username: result.users.username,
        name: result.users.displayName || result.users.username,
        displayName: result.users.displayName,
        avatarUrl: result.users.avatarUrl,
        host: result.users.host,
      },
    } as Note;
  }

  async findByUri(uri: string): Promise<Note | null> {
    const [result] = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(eq(notes.uri, uri))
      .limit(1);

    if (!result) {
      return null;
    }

    return {
      ...result.notes,
      user: {
        id: result.users.id,
        username: result.users.username,
        name: result.users.displayName || result.users.username,
        displayName: result.users.displayName,
        avatarUrl: result.users.avatarUrl,
        host: result.users.host,
      },
    } as Note;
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

    const results = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit);

    return results.map(
      (r) =>
        ({
          ...r.notes,
          user: {
            id: r.users.id,
            username: r.users.username,
            name: r.users.displayName || r.users.username,
            displayName: r.users.displayName,
            avatarUrl: r.users.avatarUrl,
            host: r.users.host,
            profileEmojis: r.users.profileEmojis,
          },
        }) as Note,
    );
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

    const results = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit);

    return results.map(
      (r) =>
        ({
          ...r.notes,
          user: {
            id: r.users.id,
            username: r.users.username,
            name: r.users.displayName || r.users.username,
            displayName: r.users.displayName,
            avatarUrl: r.users.avatarUrl,
            host: r.users.host,
            profileEmojis: r.users.profileEmojis,
          },
        }) as Note,
    );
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

    const results = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit);

    return results.map(
      (r) =>
        ({
          ...r.notes,
          user: {
            id: r.users.id,
            username: r.users.username,
            name: r.users.displayName || r.users.username,
            displayName: r.users.displayName,
            avatarUrl: r.users.avatarUrl,
            host: r.users.host,
            profileEmojis: r.users.profileEmojis,
          },
        }) as Note,
    );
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

    const results = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit);

    return results.map(
      (r) =>
        ({
          ...r.notes,
          user: {
            id: r.users.id,
            username: r.users.username,
            name: r.users.displayName || r.users.username,
            displayName: r.users.displayName,
            avatarUrl: r.users.avatarUrl,
            host: r.users.host,
            profileEmojis: r.users.profileEmojis,
          },
        }) as Note,
    );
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

    const results = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit);

    return results.map(
      (r) =>
        ({
          ...r.notes,
          user: {
            id: r.users.id,
            username: r.users.username,
            name: r.users.displayName || r.users.username,
            displayName: r.users.displayName,
            avatarUrl: r.users.avatarUrl,
            host: r.users.host,
            profileEmojis: r.users.profileEmojis,
          },
        }) as Note,
    );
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

    const results = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit);

    return results.map(
      (r) =>
        ({
          ...r.notes,
          user: {
            id: r.users.id,
            username: r.users.username,
            name: r.users.displayName || r.users.username,
            displayName: r.users.displayName,
            avatarUrl: r.users.avatarUrl,
            host: r.users.host,
            profileEmojis: r.users.profileEmojis,
          },
        }) as Note,
    );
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

    const results = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit);

    return results.map(
      (r) =>
        ({
          ...r.notes,
          user: {
            id: r.users.id,
            username: r.users.username,
            name: r.users.displayName || r.users.username,
            displayName: r.users.displayName,
            avatarUrl: r.users.avatarUrl,
            host: r.users.host,
            profileEmojis: r.users.profileEmojis,
          },
        }) as Note,
    );
  }

  async update(id: string, data: Partial<Omit<Note, "id" | "createdAt">>): Promise<Note> {
    await this.db
      .update(notes)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(notes.id, id));

    // MySQL doesn't support RETURNING, fetch the updated record
    const [result] = await this.db.select().from(notes).where(eq(notes.id, id)).limit(1);

    if (!result) {
      throw new Error("Note not found");
    }

    return result as Note;
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(notes).where(eq(notes.id, id));
  }

  async count(localOnly = false): Promise<number> {
    if (localOnly) {
      const [result] = await this.db
        .select({ count: sql<number>`CAST(COUNT(*) AS SIGNED)` })
        .from(notes)
        .innerJoin(users, eq(notes.userId, users.id))
        .where(and(isNull(users.host), eq(notes.isDeleted, false)));

      return result?.count ?? 0;
    }

    const [result] = await this.db
      .select({ count: sql<number>`CAST(COUNT(*) AS SIGNED)` })
      .from(notes)
      .where(eq(notes.isDeleted, false));

    return result?.count ?? 0;
  }

  async countByUserId(userId: string): Promise<number> {
    const [result] = await this.db
      .select({ count: sql<number>`CAST(COUNT(*) AS SIGNED)` })
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.isDeleted, false)));

    return result?.count ?? 0;
  }

  async incrementRepliesCount(noteId: string): Promise<void> {
    await this.db
      .update(notes)
      .set({ repliesCount: sql`${notes.repliesCount} + 1` })
      .where(eq(notes.id, noteId));
  }

  async decrementRepliesCount(noteId: string): Promise<void> {
    await this.db
      .update(notes)
      .set({ repliesCount: sql`GREATEST(${notes.repliesCount} - 1, 0)` })
      .where(eq(notes.id, noteId));
  }

  async incrementRenoteCount(noteId: string): Promise<void> {
    await this.db
      .update(notes)
      .set({ renoteCount: sql`${notes.renoteCount} + 1` })
      .where(eq(notes.id, noteId));
  }

  async decrementRenoteCount(noteId: string): Promise<void> {
    await this.db
      .update(notes)
      .set({ renoteCount: sql`GREATEST(${notes.renoteCount} - 1, 0)` })
      .where(eq(notes.id, noteId));
  }

  async softDelete(id: string, deletedById: string, reason?: string): Promise<Note | null> {
    await this.db
      .update(notes)
      .set({
        isDeleted: true,
        deletedAt: new Date(),
        deletedById,
        deletionReason: reason ?? null,
        updatedAt: new Date(),
      })
      .where(eq(notes.id, id));

    // MySQL doesn't support RETURNING, fetch the updated record
    const [result] = await this.db.select().from(notes).where(eq(notes.id, id)).limit(1);

    return (result as Note) ?? null;
  }

  async restore(id: string): Promise<Note | null> {
    await this.db
      .update(notes)
      .set({
        isDeleted: false,
        deletedAt: null,
        deletedById: null,
        deletionReason: null,
        updatedAt: new Date(),
      })
      .where(eq(notes.id, id));

    // MySQL doesn't support RETURNING, fetch the updated record
    const [result] = await this.db.select().from(notes).where(eq(notes.id, id)).limit(1);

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

    const results = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.deletedAt))
      .limit(limit)
      .offset(offset);

    return results.map(
      (r) =>
        ({
          ...r.notes,
          user: {
            id: r.users.id,
            username: r.users.username,
            name: r.users.displayName || r.users.username,
            displayName: r.users.displayName,
            avatarUrl: r.users.avatarUrl,
            host: r.users.host,
          },
        }) as Note,
    );
  }

  /**
   * SQL condition: the note's `mentions` JSON array contains the given user ID.
   *
   * @param userId - User ID to look for in `notes.mentions`
   * @returns SQL condition usable in a WHERE clause
   */
  private mentionsContain(userId: string): SQL {
    return sql`JSON_CONTAINS(${notes.mentions}, ${JSON.stringify(userId)})`;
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

  /**
   * Runs a note+author query for the given conditions, newest first.
   */
  private async selectNotesWithUser(conditions: SQL[], limit: number): Promise<Note[]> {
    const results = await this.db
      .select()
      .from(notes)
      .innerJoin(users, eq(notes.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.createdAt))
      .limit(limit);

    return results.map(
      (r) =>
        ({
          ...r.notes,
          user: {
            id: r.users.id,
            username: r.users.username,
            name: r.users.displayName || r.users.username,
            displayName: r.users.displayName,
            avatarUrl: r.users.avatarUrl,
            host: r.users.host,
            profileEmojis: r.users.profileEmojis,
          },
        }) as Note,
    );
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

    return this.selectNotesWithUser(conditions, limit);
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

    return this.selectNotesWithUser(conditions, limit);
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

    return this.selectNotesWithUser(conditions, limit);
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
    //   (checked on the first two array slots, which covers a single self-mention)
    // - When I receive: I'm in mentions, partner is the sender
    // DISTINCT ON is not available in MySQL, so pick the latest note per
    // partner with ROW_NUMBER() (MySQL 8.0+ / MariaDB 10.2+).
    const result = await this.db.execute(sql`
      WITH dm_conversations AS (
        SELECT
          n.id AS note_id,
          n.text AS note_text,
          n.created_at AS created_at,
          CASE
            WHEN n.user_id = ${userId} THEN
              CASE
                WHEN JSON_UNQUOTE(JSON_EXTRACT(n.mentions, '$[0]')) <> ${userId}
                  THEN JSON_UNQUOTE(JSON_EXTRACT(n.mentions, '$[0]'))
                ELSE JSON_UNQUOTE(JSON_EXTRACT(n.mentions, '$[1]'))
              END
            ELSE n.user_id
          END AS partner_id
        FROM notes n
        WHERE n.visibility = 'specified'
          AND n.is_deleted = false
          AND (
            (n.user_id = ${userId} AND JSON_LENGTH(n.mentions) > 0)
            OR JSON_CONTAINS(n.mentions, ${JSON.stringify(userId)})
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
        WHERE partner_id IS NOT NULL AND partner_id <> '' AND partner_id <> ${userId}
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
        -- Format as UTC ISO-8601 in SQL: Drizzle stores datetime values as UTC, but
        -- mysql2 converts raw DATETIME results using the process time zone
        DATE_FORMAT(l.created_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS last_note_created_at
      FROM latest_per_partner l
      INNER JOIN users u ON u.id = l.partner_id
      WHERE l.rn = 1
      ORDER BY l.created_at DESC, l.note_id DESC
      LIMIT ${limit}
    `);

    // MySQL execute returns [rows, fields]
    const rows = result[0] as unknown as Array<{
      partner_id: string;
      partner_username: string;
      partner_display_name: string | null;
      partner_avatar_url: string | null;
      partner_host: string | null;
      partner_profile_emojis: string | Array<{ name: string; url: string }> | null;
      last_note_id: string;
      last_note_text: string | null;
      last_note_created_at: string;
    }>;

    return rows.map((row) => ({
      partnerId: row.partner_id,
      partnerUsername: row.partner_username,
      partnerDisplayName: row.partner_display_name,
      partnerAvatarUrl: row.partner_avatar_url,
      partnerHost: row.partner_host,
      // mysql2 parses JSON columns on MySQL, but MariaDB returns JSON as text
      partnerProfileEmojis:
        typeof row.partner_profile_emojis === "string"
          ? (JSON.parse(row.partner_profile_emojis) as Array<{ name: string; url: string }>)
          : row.partner_profile_emojis,
      lastNoteId: row.last_note_id,
      lastNoteText: row.last_note_text,
      lastNoteCreatedAt: new Date(row.last_note_created_at),
    }));
  }
}
