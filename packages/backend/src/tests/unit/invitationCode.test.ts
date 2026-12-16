/**
 * Invitation Code Generation Unit Tests
 *
 * Tests that invitation codes are generated with a CSPRNG and have the expected shape.
 */

import { describe, test, expect, spyOn } from "bun:test";
import {
  generateInvitationCode,
  INVITATION_CODE_ALPHABET,
  INVITATION_CODE_LENGTH,
} from "../../utils/invitationCode.js";

describe("generateInvitationCode", () => {
  test("generates a 16-character code by default", () => {
    expect(INVITATION_CODE_LENGTH).toBe(16);
    expect(generateInvitationCode()).toHaveLength(16);
  });

  test("respects a custom length", () => {
    expect(generateInvitationCode(24)).toHaveLength(24);
  });

  test("uses only characters from the alphabet", () => {
    const allowed = new RegExp(`^[${INVITATION_CODE_ALPHABET}]+$`);
    for (let i = 0; i < 200; i++) {
      expect(generateInvitationCode()).toMatch(allowed);
    }
  });

  test("alphabet has 32 characters without confusing ones", () => {
    // 32 divides 256, so `byte % 32` is unbiased
    expect(INVITATION_CODE_ALPHABET).toHaveLength(32);
    expect(new Set(INVITATION_CODE_ALPHABET).size).toBe(32);
    for (const ch of ["I", "O", "0", "1"]) {
      expect(INVITATION_CODE_ALPHABET).not.toContain(ch);
    }
  });

  test("draws randomness from crypto.getRandomValues, not Math.random", () => {
    const mathRandom = spyOn(Math, "random");
    const getRandomValues = spyOn(crypto, "getRandomValues");
    try {
      generateInvitationCode();
      expect(mathRandom).not.toHaveBeenCalled();
      expect(getRandomValues).toHaveBeenCalledTimes(1);
    } finally {
      mathRandom.mockRestore();
      getRandomValues.mockRestore();
    }
  });

  test("does not repeat codes across many generations", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      codes.add(generateInvitationCode());
    }
    expect(codes.size).toBe(1000);
  });
});
