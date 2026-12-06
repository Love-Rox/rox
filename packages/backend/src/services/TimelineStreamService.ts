/**
 * Timeline Stream Service
 *
 * Provides Server-Sent Events (SSE) for real-time timeline updates.
 * Uses an event emitter pattern to broadcast new notes to connected clients.
 *
 * Supports multiple timeline channels:
 * - home: Notes from followed users (per-user channel)
 * - local: All local public notes (shared channel)
 * - global: Local and remote public notes, excluding local-only notes (shared channel)
 * - social: Local + followed users' public notes (per-user channel)
 *
 * @module services/TimelineStreamService
 */

import { EventEmitter } from "events";
import { isPubliclyVisible } from "../lib/noteVisibility.js";

/**
 * Timeline event types
 */
export type TimelineEventType = "note" | "noteDeleted" | "noteUpdated" | "noteReacted";

/**
 * Timeline channel types
 */
export type TimelineChannel = "home" | "local" | "global" | "social" | "list";

/**
 * Timeline event payload
 */
export interface TimelineEvent {
  /** Event type */
  type: TimelineEventType;
  /** Note data or note ID (for delete events) */
  data: unknown;
}

/**
 * Audience of a reaction event, derived from the reacted note's visibility.
 */
export interface ReactionAudience {
  /** Note author's user ID (always allowed), or null if unknown */
  authorId: string | null;
  /** Note visibility (public, home, followers, specified) */
  visibility: string;
  /** Whether the note is local-only (excluded from the global channel) */
  localOnly: boolean;
  /**
   * Connected users (besides the author) allowed to see a non-public note.
   * Ignored for `public` / `home` notes.
   */
  allowedUserIds?: ReadonlySet<string>;
}

/**
 * Connection metrics for monitoring
 */
export interface TimelineConnectionMetrics {
  /** Total number of active connections */
  totalConnections: number;
  /** Number of unique users connected to home timeline */
  uniqueHomeUsers: number;
  /** Number of connections to local timeline */
  localTimelineConnections: number;
  /** Number of connections to global timeline */
  globalTimelineConnections: number;
  /** Number of unique users connected to social timeline */
  uniqueSocialUsers: number;
  /** Number of list timeline subscriptions */
  listTimelineConnections: number;
  /** Total notes pushed since service start */
  totalNotesPushed: number;
  /** Peak concurrent connections reached */
  peakConnections: number;
  /** Service uptime in milliseconds */
  uptimeMs: number;
  /** Memory usage in bytes */
  memoryUsageBytes: number;
}

/**
 * Timeline Stream Service
 *
 * Singleton service that manages SSE connections for real-time timeline updates.
 * Uses Node.js EventEmitter to broadcast notes to subscribed clients.
 *
 * Channel naming:
 * - `home:{userId}` - Home timeline for specific user
 * - `local` - Local public timeline (shared)
 * - `global` - Local and remote public timeline (shared)
 * - `social:{userId}` - Social timeline for specific user
 */
export class TimelineStreamService {
  private static instance: TimelineStreamService;
  private emitter: EventEmitter;

  // Connection tracking
  private homeUsers: Map<string, number> = new Map(); // userId -> connection count
  private localConnections = 0;
  private globalConnections = 0;
  private socialUsers: Map<string, number> = new Map(); // userId -> connection count
  private listConnections: Map<string, number> = new Map(); // listId -> connection count

  // Metrics
  private totalNotesPushed = 0;
  private peakConnections = 0;
  private serviceStartTime: number;

  private constructor() {
    this.emitter = new EventEmitter();
    // Increase max listeners to handle many concurrent connections
    this.emitter.setMaxListeners(10000);
    this.serviceStartTime = Date.now();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): TimelineStreamService {
    if (!TimelineStreamService.instance) {
      TimelineStreamService.instance = new TimelineStreamService();
    }
    return TimelineStreamService.instance;
  }

  /**
   * Subscribe to home timeline for a user
   *
   * @param userId - User ID to subscribe to
   * @param callback - Callback to receive timeline events
   * @returns Unsubscribe function
   */
  subscribeHome(userId: string, callback: (event: TimelineEvent) => void): () => void {
    const channel = `home:${userId}`;
    this.emitter.on(channel, callback);

    // Track connection
    const currentCount = this.homeUsers.get(userId) || 0;
    this.homeUsers.set(userId, currentCount + 1);
    this.updatePeakConnections();

    return () => {
      this.emitter.off(channel, callback);
      const count = this.homeUsers.get(userId) || 1;
      if (count <= 1) {
        this.homeUsers.delete(userId);
      } else {
        this.homeUsers.set(userId, count - 1);
      }
    };
  }

  /**
   * Subscribe to local timeline
   *
   * @param callback - Callback to receive timeline events
   * @returns Unsubscribe function
   */
  subscribeLocal(callback: (event: TimelineEvent) => void): () => void {
    const channel = "local";
    this.emitter.on(channel, callback);

    this.localConnections++;
    this.updatePeakConnections();

    return () => {
      this.emitter.off(channel, callback);
      this.localConnections = Math.max(0, this.localConnections - 1);
    };
  }

  /**
   * Subscribe to global timeline
   *
   * Receives public notes from both local and remote users.
   * Local-only notes are not delivered, matching the global timeline REST endpoint.
   *
   * @param callback - Callback to receive timeline events
   * @returns Unsubscribe function
   */
  subscribeGlobal(callback: (event: TimelineEvent) => void): () => void {
    const channel = "global";
    this.emitter.on(channel, callback);

    this.globalConnections++;
    this.updatePeakConnections();

    return () => {
      this.emitter.off(channel, callback);
      this.globalConnections = Math.max(0, this.globalConnections - 1);
    };
  }

  /**
   * Subscribe to social timeline for a user
   *
   * @param userId - User ID to subscribe to
   * @param callback - Callback to receive timeline events
   * @returns Unsubscribe function
   */
  subscribeSocial(userId: string, callback: (event: TimelineEvent) => void): () => void {
    const channel = `social:${userId}`;
    this.emitter.on(channel, callback);

    // Track connection
    const currentCount = this.socialUsers.get(userId) || 0;
    this.socialUsers.set(userId, currentCount + 1);
    this.updatePeakConnections();

    return () => {
      this.emitter.off(channel, callback);
      const count = this.socialUsers.get(userId) || 1;
      if (count <= 1) {
        this.socialUsers.delete(userId);
      } else {
        this.socialUsers.set(userId, count - 1);
      }
    };
  }

  /**
   * Subscribe to list timeline
   *
   * @param listId - List ID to subscribe to
   * @param callback - Callback to receive timeline events
   * @returns Unsubscribe function
   */
  subscribeList(listId: string, callback: (event: TimelineEvent) => void): () => void {
    const channel = `list:${listId}`;
    this.emitter.on(channel, callback);

    // Track connection
    const currentCount = this.listConnections.get(listId) || 0;
    this.listConnections.set(listId, currentCount + 1);
    this.updatePeakConnections();

    return () => {
      this.emitter.off(channel, callback);
      const count = this.listConnections.get(listId) || 1;
      if (count <= 1) {
        this.listConnections.delete(listId);
      } else {
        this.listConnections.set(listId, count - 1);
      }
    };
  }

  /**
   * Push a new note to home timelines of followers
   *
   * @param followerIds - Array of follower user IDs
   * @param note - Note data to push
   */
  pushToHomeTimelines(followerIds: string[], note: unknown): void {
    const event: TimelineEvent = {
      type: "note",
      data: note,
    };

    for (const followerId of followerIds) {
      const channel = `home:${followerId}`;
      if (this.emitter.listenerCount(channel) > 0) {
        this.emitter.emit(channel, event);
        this.totalNotesPushed++;
      }
    }
  }

  /**
   * Push a new note to local timeline
   *
   * @param note - Note data to push
   */
  pushToLocalTimeline(note: unknown): void {
    const event: TimelineEvent = {
      type: "note",
      data: note,
    };
    this.emitter.emit("local", event);
    this.totalNotesPushed++;
  }

  /**
   * Push a new note to global timeline
   *
   * Callers must only pass public, non-local-only notes (local or remote),
   * since the global channel is shared with anonymous subscribers.
   *
   * @param note - Note data to push
   */
  pushToGlobalTimeline(note: unknown): void {
    if (this.emitter.listenerCount("global") === 0) {
      return;
    }
    const event: TimelineEvent = {
      type: "note",
      data: note,
    };
    this.emitter.emit("global", event);
    this.totalNotesPushed++;
  }

  /**
   * Push a new note to social timelines
   *
   * @param followerIds - Array of follower user IDs (note author's followers)
   * @param note - Note data to push
   */
  pushToSocialTimelines(followerIds: string[], note: unknown): void {
    const event: TimelineEvent = {
      type: "note",
      data: note,
    };

    for (const followerId of followerIds) {
      const channel = `social:${followerId}`;
      if (this.emitter.listenerCount(channel) > 0) {
        this.emitter.emit(channel, event);
        this.totalNotesPushed++;
      }
    }
  }

  /**
   * Push a new note to list timelines
   *
   * Called when a note is created by a user who is in one or more lists.
   *
   * @param listIds - Array of list IDs that contain the note author
   * @param note - Note data to push
   */
  pushToListTimelines(listIds: string[], note: unknown): void {
    const event: TimelineEvent = {
      type: "note",
      data: note,
    };

    for (const listId of listIds) {
      const channel = `list:${listId}`;
      if (this.emitter.listenerCount(channel) > 0) {
        this.emitter.emit(channel, event);
        this.totalNotesPushed++;
      }
    }
  }

  /**
   * Push note deletion event
   *
   * @param noteId - ID of deleted note
   * @param affectedUserIds - User IDs who might have this note in their timeline
   */
  pushNoteDeleted(noteId: string, affectedUserIds: string[]): void {
    const event: TimelineEvent = {
      type: "noteDeleted",
      data: { noteId },
    };

    // Push to local and global timelines
    this.emitter.emit("local", event);
    this.emitter.emit("global", event);

    // Push to home/social timelines of affected users
    for (const userId of affectedUserIds) {
      this.emitter.emit(`home:${userId}`, event);
      this.emitter.emit(`social:${userId}`, event);
    }
  }

  /**
   * Push note reaction event
   *
   * Notifies connected clients that a note's reactions have changed.
   * This allows real-time updates of reaction counts without polling.
   *
   * Delivery is scoped by the note's visibility so that reaction activity on
   * `followers` / `specified` notes never reaches anonymous or unauthorized
   * subscribers. Notes viewable by anyone (`public` / `home`, see
   * {@link isPubliclyVisible}) are delivered to the shared channels too, so that
   * e.g. a `home` note embedded in a quote card on the global timeline updates:
   * - shared `local` channel: `public` / `home` notes
   * - shared `global` channel: `public` / `home` notes that are not local-only
   * - per-user home/social channels: everyone for `public` / `home` notes;
   *   otherwise only the author and `audience.allowedUserIds`
   *
   * @param noteId - ID of the note that was reacted to
   * @param audience - Who may receive the event (derived from the note's visibility)
   * @param reaction - The reaction emoji that was added/removed
   * @param action - Whether the reaction was added or removed
   * @param counts - Updated reaction counts for the note
   * @param emojis - Custom emoji URLs (if any)
   */
  pushNoteReacted(
    noteId: string,
    audience: ReactionAudience,
    reaction: string,
    action: "add" | "remove",
    counts: Record<string, number>,
    emojis: Record<string, string>,
  ): void {
    const event: TimelineEvent = {
      type: "noteReacted",
      data: { noteId, reaction, action, counts, emojis },
    };

    const { authorId, visibility, localOnly, allowedUserIds } = audience;
    const isLinkVisible = isPubliclyVisible({ visibility });

    // Shared channels are anonymous: only notes anyone can view (public / home)
    if (isLinkVisible) {
      this.emitter.emit("local", event);
      if (!localOnly) {
        this.emitter.emit("global", event);
      }
    }

    const canReceive = (userId: string): boolean =>
      isLinkVisible || userId === authorId || (allowedUserIds?.has(userId) ?? false);

    for (const userId of this.homeUsers.keys()) {
      if (canReceive(userId)) {
        this.emitter.emit(`home:${userId}`, event);
      }
    }
    for (const userId of this.socialUsers.keys()) {
      if (canReceive(userId)) {
        this.emitter.emit(`social:${userId}`, event);
      }
    }
  }

  /**
   * Get IDs of users with at least one open home or social timeline connection.
   *
   * Used to resolve which connected users may receive events for non-public notes.
   *
   * @returns Unique user IDs
   */
  getConnectedUserIds(): string[] {
    return [...new Set([...this.homeUsers.keys(), ...this.socialUsers.keys()])];
  }

  /**
   * Get total number of active connections
   */
  getTotalConnections(): number {
    let total = this.localConnections + this.globalConnections;
    for (const count of this.homeUsers.values()) {
      total += count;
    }
    for (const count of this.socialUsers.values()) {
      total += count;
    }
    for (const count of this.listConnections.values()) {
      total += count;
    }
    return total;
  }

  /**
   * Update peak connections if current is higher
   */
  private updatePeakConnections(): void {
    const current = this.getTotalConnections();
    if (current > this.peakConnections) {
      this.peakConnections = current;
    }
  }

  /**
   * Get connection metrics for monitoring
   *
   * @returns Current connection metrics
   */
  getMetrics(): TimelineConnectionMetrics {
    const memUsage = process.memoryUsage();
    let listConnectionCount = 0;
    for (const count of this.listConnections.values()) {
      listConnectionCount += count;
    }
    return {
      totalConnections: this.getTotalConnections(),
      uniqueHomeUsers: this.homeUsers.size,
      localTimelineConnections: this.localConnections,
      globalTimelineConnections: this.globalConnections,
      uniqueSocialUsers: this.socialUsers.size,
      listTimelineConnections: listConnectionCount,
      totalNotesPushed: this.totalNotesPushed,
      peakConnections: this.peakConnections,
      uptimeMs: Date.now() - this.serviceStartTime,
      memoryUsageBytes: memUsage.heapUsed,
    };
  }

  /**
   * Check if the service is healthy
   *
   * @returns true if the service is operational
   */
  isHealthy(): boolean {
    const memUsage = process.memoryUsage();
    const memoryThreshold = 1024 * 1024 * 1024; // 1GB
    return memUsage.heapUsed < memoryThreshold;
  }
}

/**
 * Get singleton instance
 */
export function getTimelineStreamService(): TimelineStreamService {
  return TimelineStreamService.getInstance();
}
