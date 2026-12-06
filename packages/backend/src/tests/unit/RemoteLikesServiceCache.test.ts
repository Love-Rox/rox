/**
 * RemoteLikesService cache unit tests
 *
 * Covers the per-note TTL cache around fetchRemoteLikes: cache hits,
 * expiry, running without a cache, negative caching of failures,
 * coalescing of concurrent requests and invalidation.
 */

import { describe, test, expect, mock, beforeEach } from "bun:test";
import { RemoteLikesService } from "../../services/ap/RemoteLikesService.js";
import type { ICacheService, CacheSetOptions } from "../../interfaces/ICacheService.js";
import type { IReactionRepository } from "../../interfaces/repositories/IReactionRepository.js";
import type { INoteRepository } from "../../interfaces/repositories/INoteRepository.js";
import type { IUserRepository } from "../../interfaces/repositories/IUserRepository.js";

/**
 * In-memory ICacheService with a controllable clock so TTLs can be tested.
 */
class FakeCache implements ICacheService {
  store = new Map<string, { value: unknown; expiresAt: number }>();
  now = 0;
  available = true;
  setCalls: Array<{ key: string; value: unknown; ttl?: number }> = [];

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= this.now) {
      this.store.delete(key);
      return null;
    }
    return structuredClone(entry.value) as T;
  }

  async set<T>(key: string, value: T, options?: CacheSetOptions): Promise<void> {
    this.setCalls.push({ key, value, ttl: options?.ttl });
    const expiresAt = options?.ttl ? this.now + options.ttl * 1000 : Number.POSITIVE_INFINITY;
    this.store.set(key, { value: structuredClone(value), expiresAt });
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async deletePattern(): Promise<void> {}

  async exists(key: string): Promise<boolean> {
    return (await this.get(key)) !== null;
  }

  async ttl(): Promise<number> {
    return -1;
  }

  isAvailable(): boolean {
    return this.available;
  }

  advance(seconds: number): void {
    this.now += seconds * 1000;
  }
}

const NOTE_ID = "note-1";
const NOTE_URI = "https://remote.example/notes/abc";
const LIKES_URI = "https://remote.example/notes/abc/likes";

type FetchResult = { success: boolean; data?: unknown; error?: { statusCode?: number } };

describe("RemoteLikesService cache", () => {
  let cache: FakeCache;
  let reactionRepository: Partial<IReactionRepository>;
  let noteRepository: Partial<INoteRepository>;
  let userRepository: Partial<IUserRepository>;
  let fetchActivityPubObject: ReturnType<typeof mock>;
  let noteFetchResult: FetchResult;
  let localCounts: { counts: Record<string, number>; emojis: Record<string, string> };

  /** Forget per-host rate limit state so back-to-back fetches are allowed. */
  const resetRateLimits = () => {
    (
      RemoteLikesService as unknown as { hostRateLimits: Map<string, unknown> }
    ).hostRateLimits.clear();
  };

  const createService = (cacheService?: ICacheService) => {
    const service = new RemoteLikesService(
      reactionRepository as IReactionRepository,
      noteRepository as INoteRepository,
      userRepository as IUserRepository,
      undefined,
      undefined,
      cacheService,
    );
    (service as unknown as { fetchService: unknown }).fetchService = { fetchActivityPubObject };
    return service;
  };

  beforeEach(() => {
    resetRateLimits();
    cache = new FakeCache();
    localCounts = { counts: { "👍": 1 }, emojis: {} };
    noteFetchResult = { success: true, data: { likes: LIKES_URI } };

    reactionRepository = {
      countByNoteIdWithEmojis: mock(() => Promise.resolve(structuredClone(localCounts))),
      findByUserNoteAndReaction: mock(() => Promise.resolve(null)),
    };
    noteRepository = {
      findById: mock(() =>
        Promise.resolve({ id: NOTE_ID, uri: NOTE_URI, visibility: "public" } as never),
      ),
    };
    userRepository = {
      findByUri: mock(() => Promise.resolve(null)),
    };
    fetchActivityPubObject = mock((url: string) => {
      if (url === NOTE_URI) return Promise.resolve(noteFetchResult);
      if (url === LIKES_URI) {
        return Promise.resolve({
          success: true,
          data: { type: "OrderedCollection", orderedItems: [] },
        });
      }
      return Promise.resolve({ success: false });
    });
  });

  test("serves the second request from the cache without contacting the remote", async () => {
    const service = createService(cache);

    const first = await service.fetchRemoteLikes(NOTE_ID);
    resetRateLimits();
    const second = await service.fetchRemoteLikes(NOTE_ID);

    expect(first).toEqual(localCounts);
    expect(second).toEqual(localCounts);
    // note + likes collection, once
    expect(fetchActivityPubObject).toHaveBeenCalledTimes(2);
    expect(cache.setCalls).toHaveLength(1);
    expect(cache.setCalls[0]!.ttl).toBe(RemoteLikesService.SUCCESS_CACHE_TTL);
    expect(RemoteLikesService.SUCCESS_CACHE_TTL).toBe(300);
  });

  test("cache hits read counts from the database so local reactions are not stale", async () => {
    const service = createService(cache);

    await service.fetchRemoteLikes(NOTE_ID);
    localCounts = { counts: { "👍": 2, "🎉": 1 }, emojis: {} };
    resetRateLimits();
    const second = await service.fetchRemoteLikes(NOTE_ID);

    expect(second).toEqual(localCounts);
    expect(fetchActivityPubObject).toHaveBeenCalledTimes(2);
  });

  test("fetches again after the TTL expires", async () => {
    const service = createService(cache);

    await service.fetchRemoteLikes(NOTE_ID);
    cache.advance(RemoteLikesService.SUCCESS_CACHE_TTL - 1);
    resetRateLimits();
    await service.fetchRemoteLikes(NOTE_ID);
    expect(fetchActivityPubObject).toHaveBeenCalledTimes(2);

    cache.advance(2);
    resetRateLimits();
    await service.fetchRemoteLikes(NOTE_ID);
    expect(fetchActivityPubObject).toHaveBeenCalledTimes(4);
  });

  test("works without a cache service", async () => {
    const service = createService(undefined);

    await service.fetchRemoteLikes(NOTE_ID);
    resetRateLimits();
    const second = await service.fetchRemoteLikes(NOTE_ID);

    expect(second).toEqual(localCounts);
    expect(fetchActivityPubObject).toHaveBeenCalledTimes(4);
  });

  test("bypasses the cache when it is unavailable", async () => {
    cache.available = false;
    const service = createService(cache);

    await service.fetchRemoteLikes(NOTE_ID);
    resetRateLimits();
    await service.fetchRemoteLikes(NOTE_ID);

    expect(fetchActivityPubObject).toHaveBeenCalledTimes(4);
    expect(cache.setCalls).toHaveLength(0);
  });

  test("caches failures only briefly", async () => {
    noteFetchResult = { success: false, error: { statusCode: 503 } };
    const service = createService(cache);

    const first = await service.fetchRemoteLikes(NOTE_ID);
    expect(first).toEqual(localCounts);
    expect(cache.setCalls[0]!.ttl).toBe(RemoteLikesService.FAILURE_CACHE_TTL);
    expect(RemoteLikesService.FAILURE_CACHE_TTL).toBe(60);

    // Within the negative TTL: no remote request
    cache.advance(30);
    resetRateLimits();
    const second = await service.fetchRemoteLikes(NOTE_ID);
    expect(second).toEqual(localCounts);
    expect(fetchActivityPubObject).toHaveBeenCalledTimes(1);

    // After the negative TTL: retried, and a success is cached for the full TTL
    noteFetchResult = { success: true, data: { likes: LIKES_URI } };
    cache.advance(31);
    resetRateLimits();
    await service.fetchRemoteLikes(NOTE_ID);
    expect(fetchActivityPubObject).toHaveBeenCalledTimes(3);
    expect(cache.setCalls[1]!.ttl).toBe(RemoteLikesService.SUCCESS_CACHE_TTL);
  });

  test("caches a failed likes collection fetch briefly", async () => {
    fetchActivityPubObject = mock((url: string) =>
      Promise.resolve(
        url === NOTE_URI ? noteFetchResult : { success: false, error: { statusCode: 500 } },
      ),
    );
    const service = createService(cache);

    await service.fetchRemoteLikes(NOTE_ID);

    expect(cache.setCalls).toHaveLength(1);
    expect(cache.setCalls[0]!.ttl).toBe(RemoteLikesService.FAILURE_CACHE_TTL);
  });

  test("does not cache when the host is rate limited (no request made)", async () => {
    const service = createService(cache);
    // Mark the host as just contacted
    (RemoteLikesService as unknown as { hostRateLimits: Map<string, unknown> }).hostRateLimits.set(
      "remote.example",
      { lastRequest: Date.now(), failures: 0 },
    );

    const result = await service.fetchRemoteLikes(NOTE_ID);

    expect(result).toEqual(localCounts);
    expect(fetchActivityPubObject).not.toHaveBeenCalled();
    expect(cache.setCalls).toHaveLength(0);
  });

  test("returns null and caches nothing for local notes", async () => {
    noteRepository.findById = mock(() =>
      Promise.resolve({ id: NOTE_ID, uri: null, visibility: "public" } as never),
    );
    const service = createService(cache);

    expect(await service.fetchRemoteLikes(NOTE_ID)).toBeNull();
    expect(cache.setCalls).toHaveLength(0);
  });

  test("coalesces concurrent requests for the same note", async () => {
    const service = createService(cache);
    const other = createService(cache);

    const [a, b] = await Promise.all([
      service.fetchRemoteLikes(NOTE_ID),
      other.fetchRemoteLikes(NOTE_ID),
    ]);

    expect(a).toEqual(localCounts);
    expect(b).toEqual(localCounts);
    expect(fetchActivityPubObject).toHaveBeenCalledTimes(2);
  });

  test("invalidateCache drops the entry so the next request refetches", async () => {
    const service = createService(cache);

    await service.fetchRemoteLikes(NOTE_ID);
    expect(cache.store.has(RemoteLikesService.cacheKey(NOTE_ID))).toBe(true);

    await RemoteLikesService.invalidateCache(cache, NOTE_ID);
    expect(cache.store.has(RemoteLikesService.cacheKey(NOTE_ID))).toBe(false);

    resetRateLimits();
    await service.fetchRemoteLikes(NOTE_ID);
    expect(fetchActivityPubObject).toHaveBeenCalledTimes(4);
  });

  test("invalidateCache is a no-op without a cache", async () => {
    await RemoteLikesService.invalidateCache(undefined, NOTE_ID);
    cache.available = false;
    await RemoteLikesService.invalidateCache(cache, NOTE_ID);
  });

  describe("Misskey API path", () => {
    let httpFetch: ReturnType<typeof mock>;
    let misskeyResponse: () => Promise<Response>;

    const createMisskeyService = (cacheService?: ICacheService) => {
      const service = createService(cacheService);
      (service as unknown as { httpFetch: unknown }).httpFetch = httpFetch;
      return service;
    };

    beforeEach(() => {
      // Note object without a likes collection -> Misskey API fallback
      noteFetchResult = { success: true, data: {} };
      misskeyResponse = () =>
        Promise.resolve(
          Response.json([
            { id: "r1", createdAt: "", user: { id: "u1", username: "a", host: null }, type: "🎉" },
            { id: "r2", createdAt: "", user: { id: "u2", username: "b", host: null }, type: "🎉" },
          ]),
        );
      httpFetch = mock((url: string) => {
        if (url.endsWith("/api/notes/reactions")) return misskeyResponse();
        return Promise.resolve(new Response("not found", { status: 404 }));
      });
    });

    test("caches remote counts and stores a last-known copy", async () => {
      const service = createMisskeyService(cache);

      const first = await service.fetchRemoteLikes(NOTE_ID);
      resetRateLimits();
      const second = await service.fetchRemoteLikes(NOTE_ID);

      expect(first).toEqual({ counts: { "🎉": 2 }, emojis: {} });
      expect(second).toEqual(first);
      expect(httpFetch).toHaveBeenCalledTimes(1);
      const last = cache.setCalls.find(
        (c) => c.key === RemoteLikesService.lastKnownCacheKey(NOTE_ID),
      );
      expect(last?.ttl).toBe(RemoteLikesService.LAST_KNOWN_CACHE_TTL);
      expect(RemoteLikesService.LAST_KNOWN_CACHE_TTL).toBe(3600);
    });

    test("passes a timeout signal to the Misskey API request", async () => {
      const service = createMisskeyService(cache);

      await service.fetchRemoteLikes(NOTE_ID);

      const init = httpFetch.mock.calls[0]![1] as RequestInit;
      expect(init.signal).toBeInstanceOf(AbortSignal);
    });

    test("serves last-known counts when a later fetch fails", async () => {
      const service = createMisskeyService(cache);
      await service.fetchRemoteLikes(NOTE_ID);

      // Fresh entry expires, then the remote starts failing
      cache.advance(RemoteLikesService.SUCCESS_CACHE_TTL + 1);
      misskeyResponse = () => Promise.resolve(new Response("down", { status: 503 }));
      resetRateLimits();
      const failed = await service.fetchRemoteLikes(NOTE_ID);
      expect(failed).toEqual({ counts: { "🎉": 2 }, emojis: {} });
      expect(httpFetch).toHaveBeenCalledTimes(2);

      // Negative cache hit also serves last-known counts without fetching
      resetRateLimits();
      const negativeHit = await service.fetchRemoteLikes(NOTE_ID);
      expect(negativeHit).toEqual({ counts: { "🎉": 2 }, emojis: {} });
      expect(httpFetch).toHaveBeenCalledTimes(2);
    });

    test("treats a timed-out request as a failure and falls back", async () => {
      const service = createMisskeyService(cache);
      await service.fetchRemoteLikes(NOTE_ID);

      cache.advance(RemoteLikesService.SUCCESS_CACHE_TTL + 1);
      misskeyResponse = () =>
        Promise.reject(new DOMException("The operation timed out.", "TimeoutError"));
      resetRateLimits();
      const result = await service.fetchRemoteLikes(NOTE_ID);

      expect(result).toEqual({ counts: { "🎉": 2 }, emojis: {} });
      const negative = cache.setCalls.at(-1);
      expect(negative?.key).toBe(RemoteLikesService.cacheKey(NOTE_ID));
      expect(negative?.ttl).toBe(RemoteLikesService.FAILURE_CACHE_TTL);
    });

    for (const status of [408, 429]) {
      test(`treats HTTP ${status} as a transient failure`, async () => {
        const service = createMisskeyService(cache);
        await service.fetchRemoteLikes(NOTE_ID);

        cache.advance(RemoteLikesService.SUCCESS_CACHE_TTL + 1);
        misskeyResponse = () => Promise.resolve(new Response("busy", { status }));
        resetRateLimits();
        const result = await service.fetchRemoteLikes(NOTE_ID);

        expect(result).toEqual({ counts: { "🎉": 2 }, emojis: {} });
        const entry = cache.setCalls.at(-1);
        expect(entry?.key).toBe(RemoteLikesService.cacheKey(NOTE_ID));
        expect(entry?.value).toEqual({ status: "failed" });
        expect(entry?.ttl).toBe(RemoteLikesService.FAILURE_CACHE_TTL);
        expect(cache.store.has(RemoteLikesService.lastKnownCacheKey(NOTE_ID))).toBe(true);
      });
    }

    test("treats other 4xx as an unsupported server", async () => {
      const service = createMisskeyService(cache);
      await service.fetchRemoteLikes(NOTE_ID);

      cache.advance(RemoteLikesService.SUCCESS_CACHE_TTL + 1);
      misskeyResponse = () => Promise.resolve(new Response("not found", { status: 404 }));
      resetRateLimits();
      const result = await service.fetchRemoteLikes(NOTE_ID);

      expect(result).toEqual(localCounts);
      const entry = cache.setCalls.find(
        (c, i) => i > 0 && c.key === RemoteLikesService.cacheKey(NOTE_ID),
      );
      expect(entry?.value).toEqual({ status: "synced" });
      expect(entry?.ttl).toBe(RemoteLikesService.SUCCESS_CACHE_TTL);
    });

    test("falls back to local counts when no last-known copy exists", async () => {
      misskeyResponse = () => Promise.resolve(new Response("down", { status: 503 }));
      const service = createMisskeyService(cache);

      const result = await service.fetchRemoteLikes(NOTE_ID);

      expect(result).toEqual(localCounts);
    });

    test("falls back to local counts after the last-known copy expires", async () => {
      const service = createMisskeyService(cache);
      await service.fetchRemoteLikes(NOTE_ID);

      cache.advance(RemoteLikesService.LAST_KNOWN_CACHE_TTL + 1);
      misskeyResponse = () => Promise.resolve(new Response("down", { status: 503 }));
      resetRateLimits();
      const result = await service.fetchRemoteLikes(NOTE_ID);

      expect(result).toEqual(localCounts);
    });

    test("invalidateCache keeps the last-known copy", async () => {
      const service = createMisskeyService(cache);
      await service.fetchRemoteLikes(NOTE_ID);

      await RemoteLikesService.invalidateCache(cache, NOTE_ID);

      expect(cache.store.has(RemoteLikesService.cacheKey(NOTE_ID))).toBe(false);
      expect(cache.store.has(RemoteLikesService.lastKnownCacheKey(NOTE_ID))).toBe(true);
    });
  });
});
