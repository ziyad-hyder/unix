/**
 * Detects Indian mobile numbers in listing text (title, description, swap preferences).
 * WhatsApp numbers are shared only during an active transaction, so listing text must not carry one.
 *
 * The server enforces the same rules. Test cases live in fixtures/listing-phone-cases.json, and the
 * server's tests use an identical copy: change both together.
 *
 * A candidate is a run of digits joined by single spaces, dots or dashes (optionally " - "),
 * optionally starting with "+". It counts as a mobile number when its digits are
 *   [91 or 0 prefix] + 10 digits starting 6-9   (without "+")
 *   91 + 10 digits starting 6-9                  (with "+")
 * A currency marker does not make a number safe: "₹9876543210" and "Rs 98765 43210" are flagged.
 * Not flagged:
 *   - digits glued to letters or other digits (model numbers: fx-991ES, A9876543210x, RTX 3060),
 *     except a glued currency word ("Rs9876543210", "9876543210rs" are still flagged)
 *   - separated groups that all end in "00" (price ranges such as 65000 - 70000)
 * Real prices pass because they are not 10 digits starting 6-9: ₹38,000, Rs. 1,200, 7500/-.
 */

const CANDIDATE_RUN = /\+?\d(?:(?:[ \t]*[.-][ \t]*|[ \t]+)?\d)*/g;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
// A currency word glued to the number is not a model-number prefix/suffix.
const CURRENCY_WORD_BEFORE = /(?:^|[^\p{L}\p{N}])(?:rs|inr)$/iu;
const CURRENCY_WORD_AFTER = /^(?:rs|rupees|inr)(?![\p{L}\p{N}])/iu;
const PLAIN_MOBILE = /^(?:91|0)?[6-9]\d{9}$/;
const PLUS_MOBILE = /^91[6-9]\d{9}$/;

/**
 * @param {string} text
 * @returns {boolean} true when the text contains an Indian mobile number
 */
export function containsPhoneNumber(text) {
  if (!text || typeof text !== 'string') return false;

  for (const match of text.matchAll(CANDIDATE_RUN)) {
    const run = match[0];
    const start = match.index;
    const end = start + run.length;

    const before = start > 0 ? text[start - 1] : '';
    const after = end < text.length ? text[end] : '';
    const gluedBefore = before && LETTER_OR_DIGIT.test(before)
      && !CURRENCY_WORD_BEFORE.test(text.slice(Math.max(0, start - 4), start));
    const gluedAfter = after && LETTER_OR_DIGIT.test(after)
      && !CURRENCY_WORD_AFTER.test(text.slice(end, end + 7));
    if (gluedBefore || gluedAfter) continue;

    const groups = run.replace(/^\+/, '').split(/[^\d]+/).filter(Boolean);
    if (groups.length >= 2 && groups.every((g) => g.endsWith('00'))) continue;

    const digits = groups.join('');
    if (run.startsWith('+') ? PLUS_MOBILE.test(digits) : PLAIN_MOBILE.test(digits)) return true;
  }
  return false;
}

export const LISTING_PHONE_FIELDS = Object.freeze([
  ['title', 'title'],
  ['description', 'description'],
  ['swapPreferences', 'swap preferences'],
]);

/**
 * Returns a user-facing error for the first listing field that contains a mobile number, or null.
 *
 * @param {{ title?: string, description?: string, swapPreferences?: string }} fields
 * @returns {string|null}
 */
export function listingPhoneNumberError(fields) {
  if (!fields) return null;
  for (const [key, label] of LISTING_PHONE_FIELDS) {
    if (containsPhoneNumber(fields[key])) {
      return `Please remove the phone number from the ${label}. Your WhatsApp number is shared automatically with the other person once a request is accepted.`;
    }
  }
  return null;
}
