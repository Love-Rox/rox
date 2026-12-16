/**
 * Shared types for the admin custom emoji management UI.
 *
 * @module components/admin/emojis/types
 */

/**
 * Custom emoji as returned by the emoji API.
 */
export interface CustomEmoji {
  id: string;
  name: string;
  category: string | null;
  aliases: string[];
  url: string;
  isSensitive: boolean;
  license: string | null;
  host?: string | null;
}

/**
 * Response of `GET /api/emojis`.
 */
export interface EmojisResponse {
  emojis: CustomEmoji[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Response of `GET /api/emojis/categories`.
 */
export interface CategoriesResponse {
  categories: string[];
}

/**
 * Response of `GET /api/emojis/remote`.
 */
export interface RemoteEmojisResponse {
  emojis: CustomEmoji[];
  hosts: string[];
  total: number;
}

/**
 * Result of a ZIP bulk import (`POST /api/emojis/import`).
 */
export interface ImportResult {
  success: number;
  skipped: number;
  failed: number;
  details: Array<{
    name: string;
    status: "success" | "skipped" | "failed";
    reason?: string;
  }>;
}

/**
 * Tabs available on the admin emoji page.
 */
export type TabType = "local" | "remote" | "import";
