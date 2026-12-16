/**
 * Invitation code generation
 *
 * Generates invitation codes with the Web Crypto API's CSPRNG
 * (`crypto.getRandomValues()`), so codes cannot be predicted from
 * previously issued ones.
 *
 * @module utils/invitationCode
 */

/**
 * Characters used in invitation codes.
 *
 * Excludes characters that are easy to confuse (I, O, 0, 1).
 * The alphabet has exactly 32 characters, which divides 256 evenly,
 * so mapping a random byte with `% 32` has no modulo bias.
 */
export const INVITATION_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Default length of generated invitation codes.
 *
 * 16 characters from a 32-character alphabet give 80 bits of entropy.
 */
export const INVITATION_CODE_LENGTH = 16;

/**
 * Generate a random invitation code.
 *
 * @param length - Number of characters in the code (default: {@link INVITATION_CODE_LENGTH})
 * @returns An uppercase invitation code made of {@link INVITATION_CODE_ALPHABET} characters
 *
 * @example
 * ```typescript
 * const code = generateInvitationCode();
 * // => 'K7QXM2HPZ9RD4TWB'
 * ```
 */
export function generateInvitationCode(length: number = INVITATION_CODE_LENGTH): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const byte of bytes) {
    code += INVITATION_CODE_ALPHABET[byte % INVITATION_CODE_ALPHABET.length];
  }
  return code;
}
