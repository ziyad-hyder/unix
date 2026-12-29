import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { containsPhoneNumber, listingPhoneNumberError } from './listingText.js';

// Shared with the server's tests (identical copy there).
const { phones: PHONES, notPhones: NOT_PHONES } = JSON.parse(
  readFileSync(new URL('./fixtures/listing-phone-cases.json', import.meta.url), 'utf8'),
);

describe('containsPhoneNumber', () => {
  for (const text of PHONES) {
    it(`flags: ${text}`, () => assert.equal(containsPhoneNumber(text), true));
  }
  for (const text of NOT_PHONES) {
    it(`allows: ${text || '(empty)'}`, () => assert.equal(containsPhoneNumber(text), false));
  }
  it('handles null and non-strings', () => {
    assert.equal(containsPhoneNumber(null), false);
    assert.equal(containsPhoneNumber(undefined), false);
    assert.equal(containsPhoneNumber(9876543210), false);
  });
});

describe('listingPhoneNumberError', () => {
  it('names the first field that contains a number', () => {
    assert.match(listingPhoneNumberError({ title: 'Calculator 9876543210' }), /from the title\./);
    assert.match(listingPhoneNumberError({ title: 'Calculator', description: 'call +91 98765 43210' }), /from the description\./);
    assert.match(listingPhoneNumberError({ title: 'x', description: 'y', swapPreferences: 'text 98765-43210' }), /from the swap preferences\./);
  });
  it('returns null for clean listings', () => {
    assert.equal(listingPhoneNumberError({ title: 'fx-991ES', description: 'Rs. 1,200', swapPreferences: 'any drafter' }), null);
    assert.equal(listingPhoneNumberError(null), null);
  });
});
