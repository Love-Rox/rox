/**
 * Instance OGP Meta Tests
 *
 * Ensures OGP instance name / theme color come from instance settings,
 * with safe fallbacks for missing or invalid values.
 */

import { describe, test, expect } from "bun:test";
import {
  resolveInstanceOgpMeta,
  OGP_FALLBACK_INSTANCE_NAME,
  OGP_FALLBACK_THEME_COLOR,
} from "../lib/api/instanceOgp";

describe("resolveInstanceOgpMeta", () => {
  test("uses the configured instance name and primary color", () => {
    expect(resolveInstanceOgpMeta({ name: "My Rox", theme: { primaryColor: "#3b82f6" } })).toEqual({
      instanceName: "My Rox",
      themeColor: "#3b82f6",
    });
  });

  test("falls back when instance info is unavailable", () => {
    expect(resolveInstanceOgpMeta(null)).toEqual({
      instanceName: OGP_FALLBACK_INSTANCE_NAME,
      themeColor: OGP_FALLBACK_THEME_COLOR,
    });
  });

  test("falls back for blank names and missing theme", () => {
    expect(resolveInstanceOgpMeta({ name: "   " })).toEqual({
      instanceName: OGP_FALLBACK_INSTANCE_NAME,
      themeColor: OGP_FALLBACK_THEME_COLOR,
    });
  });

  test("rejects colors that are not #RRGGBB", () => {
    for (const primaryColor of ["blue", "#fff", "#12345g", "red;}</style>", null]) {
      expect(resolveInstanceOgpMeta({ name: "X", theme: { primaryColor } }).themeColor).toBe(
        OGP_FALLBACK_THEME_COLOR,
      );
    }
  });

  test("trims surrounding whitespace", () => {
    expect(
      resolveInstanceOgpMeta({ name: "  Rox Town ", theme: { primaryColor: " #ABCDEF " } }),
    ).toEqual({ instanceName: "Rox Town", themeColor: "#ABCDEF" });
  });
});
