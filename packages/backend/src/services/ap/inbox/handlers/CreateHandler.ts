/**
 * Create Activity Handler
 *
 * Processes Create activities for new objects (notes, etc).
 *
 * @module services/ap/inbox/handlers/CreateHandler
 */

import type { Context } from "hono";
import type { Note } from "../../../../db/schema/pg.js";
import type { Activity, HandlerContext, HandlerResult } from "../types.js";
import { BaseHandler } from "./BaseHandler.js";
import { getTimelineStreamService } from "../../../TimelineStreamService.js";
import { extractRefUri, isHttpUrl, isSameOrigin } from "../../../../utils/federationUrl.js";
import { isPubliclyVisible } from "../../../../lib/noteVisibility.js";

/**
 * Handler for Create activities
 *
 * Currently handles:
 * - Create Note: Stores remote posts in local database
 * - Create Article: Same as Note
 */
export class CreateHandler extends BaseHandler {
  readonly activityType = "Create";

  async handle(activity: Activity, context: HandlerContext): Promise<HandlerResult> {
    const { c } = context;

    try {
      const object = activity.object;

      if (!object || typeof object !== "object") {
        this.warn("Invalid Create activity: missing or invalid object");
        return this.failure("Invalid Create activity: missing or invalid object");
      }

      const objectType = (object as { type?: string }).type;

      // Only handle Note and Article objects for now
      if (objectType !== "Note" && objectType !== "Article") {
        this.log("ℹ️", `Unsupported object type: ${objectType}`);
        return this.success(`Unsupported object type: ${objectType}`);
      }

      // Log incoming activity details for debugging DMs
      const apObject = object as {
        type?: string;
        to?: string | string[];
        cc?: string | string[];
        id?: string;
        attributedTo?: unknown;
      };

      // 署名済みアクター以外の投稿を作成させない (author/origin binding)
      const actorUri = this.getActorUri(activity);
      const attributedTo = extractRefUri(apObject.attributedTo);
      if (!attributedTo || attributedTo !== actorUri) {
        this.warn(`Create rejected: attributedTo (${attributedTo}) does not match actor`);
        return this.failure("Invalid Create activity: attributedTo does not match actor");
      }
      if (!isHttpUrl(apObject.id) || !isSameOrigin(apObject.id, actorUri)) {
        this.warn(`Create rejected: object id is not an http(s) URL on the actor's origin`);
        return this.failure("Invalid Create activity: object id origin does not match actor");
      }
      this.log(
        "📥",
        `Create: Receiving ${objectType} from ${activity.actor} | to: ${JSON.stringify(apObject.to)} | cc: ${JSON.stringify(apObject.cc)}`,
      );

      // Remember whether the note was already stored, so that re-delivered or
      // previously fetched notes are not streamed to the global timeline again
      const alreadyKnown = await this.isKnownNote(c, apObject.id);

      // Process the note using injected service
      const remoteNoteService = this.getRemoteNoteService(c);
      // Cast to the expected APNote type - validation already done above
      const note = await remoteNoteService.processNote(
        object as Parameters<typeof remoteNoteService.processNote>[0],
      );

      this.log(
        "✅",
        `Note created: ${note.id} (URI: ${note.uri}) | visibility: ${note.visibility} | mentions: ${JSON.stringify(note.mentions)}`,
      );

      // Push to the global timeline and to timelines of local followers
      if (note.visibility === "public") {
        try {
          const followRepository = this.getFollowRepository(c);
          const userRepository = this.getUserRepository(c);

          const author = await userRepository.findById(note.userId);

          // Find local users who follow this remote user
          const followers = await followRepository.findByFolloweeId(note.userId, 10000);
          const localFollowerIds = followers.map((f) => f.followerId);

          // Only newly received remote notes go to the global timeline.
          // Local notes are already streamed by NoteService when they are created.
          const pushToGlobal = !alreadyKnown && !note.localOnly && Boolean(author?.host);

          if (localFollowerIds.length > 0 || pushToGlobal) {
            // Create note with user and file data for WebSocket push
            // Include both 'name' and 'displayName' for frontend compatibility
            const noteWithUser: Record<string, unknown> = {
              ...(await this.hydrateFiles(c, note)),
              user: author ? this.toStreamUser(author) : null,
            };

            // Embed replied-to / renoted notes so streamed quotes and replies render
            // without a reload (same as NoteService.pushToTimelineStreams)
            if (note.replyId) {
              const reply = await this.hydrateReferencedNote(c, note.replyId);
              if (reply) noteWithUser.reply = reply;
            }
            if (note.renoteId) {
              const renote = await this.hydrateReferencedNote(c, note.renoteId);
              if (renote) noteWithUser.renote = renote;
            }

            await this.attachStreamReactions(c, noteWithUser);

            const streamService = getTimelineStreamService();

            if (localFollowerIds.length > 0) {
              streamService.pushToSocialTimelines(localFollowerIds, noteWithUser);
              streamService.pushToHomeTimelines(localFollowerIds, noteWithUser);
              this.log("📡", `Pushed to ${localFollowerIds.length} followers' timelines`);
            }

            if (pushToGlobal) {
              streamService.pushToGlobalTimeline(noteWithUser);
            }
          }
        } catch (err) {
          // Don't fail the activity if timeline push fails
          this.warn(`Failed to push to timelines: ${err}`);
        }
      }

      return this.success(`Note created: ${note.id}`);
    } catch (error) {
      this.error("Failed to handle Create activity:", error as Error);
      return this.failure("Failed to handle Create activity", error as Error);
    }
  }

  /**
   * Check whether a note with the given URI is already stored.
   *
   * Lookup failures are treated as "known" so that the note is not streamed
   * to the global timeline; they never fail the activity itself.
   *
   * @param c - Hono context
   * @param uri - ActivityPub object id of the note
   * @returns true if the note exists or the lookup failed
   */
  private async isKnownNote(c: Context, uri: string | undefined): Promise<boolean> {
    if (!uri) return true;
    try {
      return (await this.getNoteRepository(c).findByUri(uri)) !== null;
    } catch (err) {
      this.warn(`Failed to check for existing note: ${err}`);
      return true;
    }
  }

  /**
   * Map a user record to the author shape expected by streamed notes.
   *
   * Includes both `name` and `displayName` for frontend compatibility.
   *
   * @param user - User record
   * @returns Author object embedded as `note.user`
   */
  private toStreamUser(user: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    host: string | null;
    profileEmojis: unknown;
  }) {
    return {
      id: user.id,
      username: user.username,
      name: user.displayName || user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      host: user.host,
      profileEmojis: user.profileEmojis,
    };
  }

  /**
   * Attach locally stored reaction counts and custom emoji URLs to a streamed
   * note and its embedded `reply` / `renote`, using a single batch query.
   *
   * Stream channels are shared, so no per-viewer data is added. Failures are
   * ignored and leave the note unchanged.
   *
   * @param c - Hono context
   * @param streamNote - Note object about to be streamed (mutated in place)
   */
  private async attachStreamReactions(
    c: Context,
    streamNote: Record<string, unknown>,
  ): Promise<void> {
    const reactionRepository = c.get("reactionRepository");
    if (!reactionRepository) return;

    const targets = [streamNote, streamNote.reply, streamNote.renote].filter(
      (n): n is Record<string, unknown> & { id: string } =>
        typeof n === "object" && n !== null && typeof (n as { id?: unknown }).id === "string",
    );

    try {
      const counts = await reactionRepository.countWithEmojisByNoteIds(targets.map((n) => n.id));
      for (const target of targets) {
        const entry = counts.get(target.id);
        target.reactions = entry?.counts ?? {};
        target.reactionEmojis = entry?.emojis ?? {};
      }
    } catch (err) {
      this.warn(`Failed to attach reactions to streamed note: ${err}`);
    }
  }

  /**
   * Load a replied-to or renoted note, with files and author, for embedding
   * in a streamed note.
   *
   * Stream channels are shared with anonymous subscribers, so only notes that
   * are visible to everyone are embedded. Lookup failures are ignored.
   *
   * @param c - Hono context
   * @param noteId - ID of the referenced note
   * @returns The hydrated note, or `null` if missing, not public, or on error
   */
  private async hydrateReferencedNote(
    c: Context,
    noteId: string,
  ): Promise<Record<string, unknown> | null> {
    try {
      const referenced = await this.getNoteRepository(c).findById(noteId);
      if (!referenced || !isPubliclyVisible(referenced)) return null;

      const referencedUser = await this.getUserRepository(c).findById(referenced.userId);
      if (!referencedUser) return null;

      return {
        ...(await this.hydrateFiles(c, referenced as Note)),
        user: this.toStreamUser(referencedUser),
      };
    } catch (err) {
      this.warn(`Failed to hydrate referenced note ${noteId}: ${err}`);
      return null;
    }
  }

  /**
   * Attach file metadata to a note for timeline streaming.
   *
   * @param c - Hono context
   * @param note - Note whose `fileIds` should be resolved
   * @returns The note with a `files` array when it has attachments
   */
  private async hydrateFiles(c: Context, note: Note): Promise<Note & { files?: unknown[] }> {
    if (!note.fileIds || note.fileIds.length === 0) {
      return note;
    }
    const files = await c.get("driveFileRepository").findByIds(note.fileIds);
    const fileMap = new Map(files.map((f) => [f.id, f]));
    return {
      ...note,
      files: note.fileIds
        .map((id) => fileMap.get(id))
        .filter((f) => f !== undefined)
        .map((f) => ({
          id: f.id,
          url: f.url,
          thumbnailUrl: f.thumbnailUrl,
          type: f.type,
          name: f.name,
          size: f.size,
          blurhash: f.blurhash,
          isSensitive: f.isSensitive,
          comment: f.comment,
        })),
    };
  }
}
