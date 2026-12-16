/**
 * Instance metadata for OGP meta tags
 *
 * Server Components (note detail, user profile) use this to render
 * `og:site_name`, title suffixes and `theme-color` from the instance's
 * configured settings instead of hardcoded values.
 *
 * @module lib/api/instanceOgp
 */

import { apiClient } from "./client";
import type { InstanceInfo } from "../types/instance";

/** Instance name used when instance settings cannot be fetched */
export const OGP_FALLBACK_INSTANCE_NAME = "Rox Origin";

/** Theme color used when instance settings cannot be fetched or are invalid */
export const OGP_FALLBACK_THEME_COLOR = "#f97316";

/**
 * Instance values used in OGP meta tags.
 */
export interface InstanceOgpMeta {
  /** Instance name for `og:site_name` and title suffixes */
  instanceName: string;
  /** `#RRGGBB` color for `theme-color` */
  themeColor: string;
}

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

/**
 * Resolves OGP values from (possibly partial) instance info, falling back
 * to the defaults for missing, blank or invalid values.
 *
 * @param info - Instance info from `GET /api/instance`, or `null` if unavailable
 * @returns Instance name and theme color to use in OGP tags
 *
 * @example
 * ```ts
 * resolveInstanceOgpMeta({ name: "My Rox", theme: { primaryColor: "#3b82f6" } });
 * // => { instanceName: "My Rox", themeColor: "#3b82f6" }
 * ```
 */
export function resolveInstanceOgpMeta(
  info: { name?: string | null; theme?: { primaryColor?: string | null } | null } | null,
): InstanceOgpMeta {
  const name = info?.name?.trim();
  const color = info?.theme?.primaryColor?.trim();

  return {
    instanceName: name || OGP_FALLBACK_INSTANCE_NAME,
    themeColor: color && HEX_COLOR.test(color) ? color : OGP_FALLBACK_THEME_COLOR,
  };
}

/**
 * Fetches instance settings for OGP meta tags.
 *
 * Never throws: if the request fails, the fallback values are returned so
 * pages still render their meta tags.
 *
 * @returns Instance name and theme color to use in OGP tags
 *
 * @example
 * ```ts
 * const { instanceName, themeColor } = await getInstanceOgpMeta();
 * ```
 */
export async function getInstanceOgpMeta(): Promise<InstanceOgpMeta> {
  try {
    const info = await apiClient.get<InstanceInfo>("/api/instance");
    return resolveInstanceOgpMeta(info);
  } catch {
    return resolveInstanceOgpMeta(null);
  }
}
