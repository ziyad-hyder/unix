import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getFriendlyErrorMessage, getRetryAfterSeconds, ERROR_CODE_MAP } from './errors.js';

const apiError = (status, data = {}, headers = {}) => ({ response: { status, data, headers } });

test('RATE_LIMITED uses remainingSeconds from the body as a countdown', () => {
  const msg = getFriendlyErrorMessage(apiError(429, { errorCode: 'RATE_LIMITED', remainingSeconds: 125 }));
  assert.equal(msg, 'Too many attempts from this network. Please try again in 3 minutes.');
});

test('RATE_LIMITED falls back to the Retry-After header', () => {
  const msg = getFriendlyErrorMessage(apiError(429, { errorCode: 'RATE_LIMITED' }, { 'retry-after': '30' }));
  assert.equal(msg, 'Too many attempts from this network. Please try again in less than a minute.');
});

test('RATE_LIMITED without timing shows the static copy', () => {
  assert.equal(getFriendlyErrorMessage(apiError(429, { errorCode: 'RATE_LIMITED' })), ERROR_CODE_MAP.RATE_LIMITED);
});

test('EMAIL_CAPACITY shows friendly copy with hours until reset', () => {
  const msg = getFriendlyErrorMessage(apiError(503, { errorCode: 'EMAIL_CAPACITY', remainingSeconds: 5 * 3600 + 600 }));
  assert.equal(msg, "We've reached today's limit for sign-up emails. Please try again in 5 hours 10 minutes.");
});

test('EMAIL_CAPACITY without timing shows the static copy and never the raw server text', () => {
  const msg = getFriendlyErrorMessage(apiError(503, { errorCode: 'EMAIL_CAPACITY', message: 'raw server text' }));
  assert.equal(msg, ERROR_CODE_MAP.EMAIL_CAPACITY);
});

test('CODE_LOCKED countdown still works through the shared helper', () => {
  const msg = getFriendlyErrorMessage(apiError(429, { errorCode: 'CODE_LOCKED', remainingSeconds: 600 }));
  assert.equal(msg, 'Too many incorrect attempts. Try again in 10 minutes.');
});

test('getRetryAfterSeconds prefers the body, ignores junk and non-positive values', () => {
  assert.equal(getRetryAfterSeconds(apiError(429, { remainingSeconds: 42 }, { 'retry-after': '99' })), 42);
  assert.equal(getRetryAfterSeconds(apiError(429, {}, { 'retry-after': '99' })), 99);
  assert.equal(getRetryAfterSeconds(apiError(429, {}, { 'retry-after': 'soon' })), null);
  assert.equal(getRetryAfterSeconds(apiError(429, { remainingSeconds: 0 })), null);
  assert.equal(getRetryAfterSeconds(undefined), null);
});

test('errors.js loads under plain node (no Vite import.meta.env)', () => {
  assert.equal(typeof getFriendlyErrorMessage({ status: 0 }), 'string');
});

test('HANDOFF_ALREADY_RECORDED (F11) maps to friendly copy, not the raw server text', () => {
  const msg = getFriendlyErrorMessage(apiError(409, { errorCode: 'HANDOFF_ALREADY_RECORDED', message: 'raw server text' }));
  assert.equal(msg, ERROR_CODE_MAP.HANDOFF_ALREADY_RECORDED);
  assert.match(msg, /can no longer be cancelled/);
});

test('LISTING_HAS_PENDING_REQUESTS (F10) explains what can still be edited', () => {
  const msg = getFriendlyErrorMessage(apiError(409, { errorCode: 'LISTING_HAS_PENDING_REQUESTS', message: 'raw server text' }));
  assert.equal(msg, ERROR_CODE_MAP.LISTING_HAS_PENDING_REQUESTS);
  assert.match(msg, /title, description, category or photo/);
});

test('LISTING_HAS_ACTIVE_TRANSACTION maps to edit-specific copy, not the raw server text', () => {
  const msg = getFriendlyErrorMessage(apiError(409, { errorCode: 'LISTING_HAS_ACTIVE_TRANSACTION', message: 'raw server text' }));
  assert.equal(msg, ERROR_CODE_MAP.LISTING_HAS_ACTIVE_TRANSACTION);
  assert.match(msg, /can't be edited/);
});

test('CONFLICT (F17) maps to refresh-and-retry copy', () => {
  const msg = getFriendlyErrorMessage(apiError(409, { errorCode: 'CONFLICT', message: 'raw server text' }));
  assert.equal(msg, ERROR_CODE_MAP.CONFLICT);
  assert.match(msg, /Refresh the page/);
});

test('FILE_TOO_LARGE (F17) maps to friendly copy; a bare 413 (e.g. from the proxy) does too', () => {
  assert.equal(getFriendlyErrorMessage(apiError(413, { errorCode: 'FILE_TOO_LARGE' })), ERROR_CODE_MAP.FILE_TOO_LARGE);
  assert.match(getFriendlyErrorMessage(apiError(413, '<html>413 Request Entity Too Large</html>')), /too large/);
});
