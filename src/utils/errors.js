import { formatDuration } from './time.js';
import { FREEZE_AFTER_OVERDUE_HOURS, CODE_LOCK_MINUTES } from './policy.js';
import { trackEvent } from './analytics.js';

/**
 * Central Error Code Mapping & Sanitizer for UniX Frontend
 * Eliminates raw machine error codes and raw Spring exceptions from user-visible UI.
 */

export const ERROR_CODE_MAP = {
  ACCOUNT_FROZEN: `Items overdue by more than ${formatDuration(FREEZE_AFTER_OVERDUE_HOURS * 3600 * 1000)} will freeze your account, which blocks new requests until the item is returned.`,
  INVALID_CODE: 'Invalid verification code. Please check the 6-digit code and try again.',
  CODE_LOCKED: `Too many incorrect attempts. Try again in ${CODE_LOCK_MINUTES} minutes.`,
  IN_FLIGHT_TRANSACTION: 'Cannot modify or delete this item because an active transaction is currently in progress.',
  CONFLICT: 'Someone else updated this at the same time. Refresh the page and try again.',
  FILE_TOO_LARGE: 'That photo is too large to upload. Please choose an image under 5 MB.',
  LISTING_HAS_ACTIVE_TRANSACTION: 'This listing has an accepted request or an item out on rent, so it can\'t be edited until that is finished.',
  LISTING_CONTAINS_PHONE_NUMBER: 'Please remove phone numbers from the title, description and swap preferences. Your WhatsApp number is shared automatically with the other person once a request is accepted.',
  LISTING_HAS_PENDING_REQUESTS: 'This listing has pending requests. You can still edit the title, description, category or photo, but not the type, price, rental rate, rental period or deposit until you accept or decline them.',
  ILLEGAL_TRANSITION: 'This transaction action cannot be performed in its current status.',
  HANDOFF_ALREADY_RECORDED: 'The owner has already recorded the handover, so this request can no longer be cancelled. Confirm receipt, or contact the owner if you did not get the item.',
  PHONE_REQUIRED: 'A phone number is required on your profile before requesting or accepting transactions.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  UNAUTHORIZED: 'Your session has expired. Please log in again.',
  RESOURCE_NOT_FOUND: 'The requested item or transaction could not be found.',
  VALIDATION_ERROR: 'Please check your input and try again.',
  RATE_LIMITED: 'Too many attempts from this network. Please wait a few minutes and try again.',
  EMAIL_CAPACITY: "We've reached today's limit for sign-up emails. Please try again tomorrow.",
};

/**
 * Seconds until a retry is allowed, from the JSON body (`remainingSeconds`) or the
 * `Retry-After` header. Returns null when neither is a positive number.
 *
 * @param {Error|Object} err
 * @returns {number|null}
 */
export function getRetryAfterSeconds(err) {
  const fromBody = err?.response?.data?.remainingSeconds ?? err?.remainingSeconds;
  const header = err?.response?.headers?.['retry-after'];
  const raw = fromBody ?? (header != null ? parseInt(header, 10) : null);
  const seconds = Number(raw);
  return raw != null && Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

export const HTTP_STATUS_MAP = {
  0: "Can't reach the server. Check your connection and try again.",
  400: 'Invalid request. Please check the details and try again.',
  401: 'Please log in to continue.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource could not be found.',
  409: 'This transaction was updated by another action. Please refresh the page.',
  413: 'That file is too large to upload. Please choose an image under 5 MB.',
  429: 'Too many requests. Please wait a moment before trying again.',
  500: 'A server error occurred. Please try again later.',
  502: 'The server is temporarily unavailable. Please try again shortly.',
  503: 'The service is temporarily unavailable. Please try again shortly.',
};

/**
 * Returns a user-friendly error message for any API error.
 * In development, logs the full raw error to the console.
 * In production, guarantees that internal strings like "No static resource..." never show.
 *
 * @param {Error|Object} err - The error caught from an api call
 * @param {string} fallbackMessage - Fallback user message if error cannot be resolved
 * @returns {string} Sanitized, user-facing error message
 */
export function getFriendlyErrorMessage(err, fallbackMessage = 'An unexpected error occurred. Please try again.') {
  if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
    console.error('[API Error Detail]:', err);
  }

  const rawErrorCode = err?.errorCode || err?.response?.data?.errorCode;
  const status = err?.status !== undefined ? err.status : err?.response?.status;
  const resolvedErrorCode = rawErrorCode || (status !== undefined && status !== null ? `http_${status}` : 'unknown_error');

  trackEvent('error_shown', { error_code: resolvedErrorCode });

  if (status === 0) {
    return HTTP_STATUS_MAP[0];
  }

  const errorCode = rawErrorCode;

  // 1. Lockouts and limits: show the server's Retry-After as a formatted countdown
  if (errorCode === 'CODE_LOCKED') {
    const remainingSeconds = getRetryAfterSeconds(err);
    if (remainingSeconds != null) {
      const waitText = formatDuration(remainingSeconds * 1000);
      return `Too many incorrect attempts. Try again in ${waitText}.`;
    }
    return ERROR_CODE_MAP.CODE_LOCKED;
  }

  if (errorCode === 'RATE_LIMITED') {
    const remainingSeconds = getRetryAfterSeconds(err);
    if (remainingSeconds != null) {
      const waitText = formatDuration(remainingSeconds * 1000);
      return `Too many attempts from this network. Please try again in ${waitText}.`;
    }
    return ERROR_CODE_MAP.RATE_LIMITED;
  }

  if (errorCode === 'EMAIL_CAPACITY') {
    const remainingSeconds = getRetryAfterSeconds(err);
    if (remainingSeconds != null) {
      const waitText = formatDuration(remainingSeconds * 1000);
      return `We've reached today's limit for sign-up emails. Please try again in ${waitText}.`;
    }
    return ERROR_CODE_MAP.EMAIL_CAPACITY;
  }

  // 2. Check for INVALID_CODE with remaining attempts
  if (errorCode === 'INVALID_CODE') {
    const attemptsRemaining = err.response?.data?.attemptsRemaining;
    if (attemptsRemaining != null && !isNaN(attemptsRemaining)) {
      const word = attemptsRemaining === 1 ? 'attempt' : 'attempts';
      return `Invalid verification code. ${attemptsRemaining} ${word} remaining.`;
    }
    return ERROR_CODE_MAP.INVALID_CODE;
  }

  // 2. Check known error code map
  if (errorCode && ERROR_CODE_MAP[errorCode]) {
    return ERROR_CODE_MAP[errorCode];
  }

  // 3. Inspect raw message for internal strings that must NEVER be shown to user
  const rawMessage = err.message || err.response?.data?.message || err.response?.data?.error;
  if (rawMessage && typeof rawMessage === 'string') {
    const isInternalString =
      rawMessage.toLowerCase().includes('static resource') ||
      rawMessage.toLowerCase().includes('exception') ||
      rawMessage.toLowerCase().includes('spring') ||
      rawMessage.toLowerCase().includes('hibernate') ||
      rawMessage.toLowerCase().includes('stack trace') ||
      rawMessage.toLowerCase().includes('sql');

    if (!isInternalString && rawMessage.trim().length > 0 && rawMessage.trim().length < 150) {
      return rawMessage;
    }
  }

  // 4. Fallback to HTTP status mapping
  if (status != null && HTTP_STATUS_MAP[status]) {
    return HTTP_STATUS_MAP[status];
  }

  return fallbackMessage;
}
