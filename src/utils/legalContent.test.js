import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from './support.js';
import * as policy from './policy.js';
import {
  buildTermsSections,
  buildPrivacySections,
  LEGAL_LAST_UPDATED,
  TERMS_COMMUNITY_NOTE,
} from './legalContent.js';

describe('support.js & legalContent.js test suite', () => {
  test('SUPPORT_EMAIL is a non-empty real email and not the placeholder', () => {
    assert.strictEqual(typeof SUPPORT_EMAIL, 'string');
    assert.ok(SUPPORT_EMAIL.trim().length > 0);
    assert.notStrictEqual(SUPPORT_EMAIL, 'SUPPORT_EMAIL_HERE');
    assert.ok(SUPPORT_EMAIL.includes('@'));
    assert.strictEqual(SUPPORT_MAILTO, `mailto:${SUPPORT_EMAIL}`);
  });

  test('Terms sections interpolate policy numbers directly from policy.js', () => {
    const sections = buildTermsSections();
    const text = sections.flatMap((s) => [s.title, ...s.items]).join('\n');

    assert.ok(text.includes(`${policy.RENT_ACCEPT_EXPIRY_HOURS} hours`));
    assert.ok(text.includes(`${policy.SELL_SWAP_ACCEPT_EXPIRY_DAYS} days`));
    assert.ok(text.includes(`${policy.CODE_MAX_ATTEMPTS} incorrect codes`));
    assert.ok(text.includes(`${policy.CODE_LOCK_MINUTES} minutes`));
    assert.ok(text.includes(`${policy.AUTO_START_HOURS} hours`));
    assert.ok(text.includes(`${policy.AUTO_COMPLETE_HOURS} hours`));
    assert.ok(text.includes(`${policy.FREEZE_AFTER_OVERDUE_HOURS} hours`));
    assert.ok(text.includes(`${policy.CHRONIC_LATE_THRESHOLD} or more late rentals`));
    assert.ok(text.includes(`${policy.CHRONIC_LATE_WINDOW_DAYS}-day`));
    assert.ok(text.includes(`${policy.CHRONIC_FREEZE_DAYS}-day`));
    assert.ok(text.includes(SUPPORT_EMAIL));
    assert.strictEqual(LEGAL_LAST_UPDATED, '8 December 2026');
    assert.strictEqual(
      TERMS_COMMUNITY_NOTE,
      'Plain-language summary for the KITSW community, not legal advice.'
    );
  });

  test('Privacy sections reference SUPPORT_EMAIL', () => {
    const sections = buildPrivacySections();
    const text = sections.flatMap((s) => [s.title, ...s.items]).join('\n');
    assert.ok(text.includes(SUPPORT_EMAIL));
  });
});
