/**
 * Central Policy Constants for UniX Platform
 * Defines lifecycle windows, limits, and penalties matching backend configuration.
 */

export const AUTO_START_HOURS = 12;
export const AUTO_COMPLETE_HOURS = 48;
export const FREEZE_AFTER_OVERDUE_HOURS = 72;
export const CODE_LOCK_MINUTES = 10;
export const CODE_MAX_ATTEMPTS = 5;

export const CHRONIC_LATE_THRESHOLD = 3;
export const CHRONIC_LATE_WINDOW_DAYS = 180;
export const CHRONIC_FREEZE_DAYS = 30;
export const RENT_ACCEPT_EXPIRY_HOURS = 48;
export const SELL_SWAP_ACCEPT_EXPIRY_DAYS = 7;
