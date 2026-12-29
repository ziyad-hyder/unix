/**
 * Standardized Labels and Enum Display Mappings
 * Ensures consistent vocabulary across filters, cards, modals, and request views.
 */

export const CATEGORY_LABELS = {
  ALL: 'All Items',
  CALCULATOR: 'Calculators',
  DRAFTING: 'Drafting Kits',
  ELECTRONICS: 'Electronics',
  OTHER: 'Other Resources',
};

export const TYPE_LABELS = {
  ALL: 'All Types',
  SELL: 'Buy',
  RENT: 'Rent',
  SWAP: 'Swap',
};

export const RENTAL_PERIOD_LABELS = {
  DAILY: 'per day',
  WEEKLY: 'per week',
  MONTHLY: 'per month',
  SEMESTER: 'per semester',
};

/**
 * Display labels for every transaction status value the API returns.
 * Display only: the API values themselves are unchanged.
 */
export const TRANSACTION_STATUS_LABELS = Object.freeze({
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  ACTIVE_LEASE: 'Active rental',
  OVERDUE: 'Overdue',
  RETURN_PENDING: 'Return pending',
  COMPLETED: 'Completed',
  REJECTED: 'Declined',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
});

/**
 * Fallback helper that formats strings into Title Case.
 * e.g. "LAB_EQUIPMENT" -> "Lab Equipment", "textbooks" -> "Textbooks"
 */
export function toTitleCase(val) {
  if (val == null || typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  return trimmed
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Returns human-friendly label for a category.
 * Falls back to Title Case for unknown values.
 */
export function categoryLabel(category) {
  if (!category) return '';
  return CATEGORY_LABELS[category] || toTitleCase(category);
}

/**
 * Returns human-friendly label for a listing type (Buy, Rent, Swap).
 * Falls back to Title Case for unknown values.
 */
export function typeLabel(type) {
  if (!type) return '';
  return TYPE_LABELS[type] || toTitleCase(type);
}

/**
 * Returns the readable label for a transaction status ("ACTIVE_LEASE" -> "Active rental").
 * Unknown future values fall back to sentence case ("SOME_NEW_STATE" -> "Some new state"),
 * so a raw enum never reaches the UI.
 */
export function transactionStatusLabel(status) {
  if (!status || typeof status !== 'string') return '';
  if (Object.prototype.hasOwnProperty.call(TRANSACTION_STATUS_LABELS, status)) {
    return TRANSACTION_STATUS_LABELS[status];
  }
  const words = status.trim().replace(/[_-]+/g, ' ').toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}

/**
 * Returns action/CTA label for a listing type (e.g. "Request to Buy").
 */
export function typeActionLabel(type) {
  const label = typeLabel(type);
  if (!label) return 'Request Item';
  return `Request to ${label}`;
}

/**
 * Returns human-friendly label for a rental period ("per day", "per week", etc.).
 * Falls back to Title Case for unknown values.
 */
export function rentalPeriodLabel(period) {
  if (!period) return '';
  return RENTAL_PERIOD_LABELS[period] || toTitleCase(period);
}

/**
 * Formats a price value.
 * - If null, undefined, or empty string: returns fallback ("Price on request" or "").
 * - If real 0 (number or string '0'): returns "Free".
 * - If positive number: returns formatted currency "₹X,XXX".
 * - Never returns "₹0".
 */
export function formatPrice(price, { fallback = 'Price on request' } = {}) {
  if (price === null || price === undefined || price === '') {
    return fallback;
  }
  const num = Number(price);
  if (isNaN(num)) {
    return fallback;
  }
  if (num === 0) {
    return 'Free';
  }
  return `₹${num.toLocaleString('en-IN')}`;
}
