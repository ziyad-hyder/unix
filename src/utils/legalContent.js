import {
  AUTO_START_HOURS,
  AUTO_COMPLETE_HOURS,
  FREEZE_AFTER_OVERDUE_HOURS,
  CODE_LOCK_MINUTES,
  CODE_MAX_ATTEMPTS,
  CHRONIC_LATE_THRESHOLD,
  CHRONIC_LATE_WINDOW_DAYS,
  CHRONIC_FREEZE_DAYS,
  RENT_ACCEPT_EXPIRY_HOURS,
  SELL_SWAP_ACCEPT_EXPIRY_DAYS,
} from './policy.js';
import { SUPPORT_EMAIL } from './support.js';

export const LEGAL_LAST_UPDATED = '8 December 2026';
export const TERMS_COMMUNITY_NOTE = 'Plain-language summary for the KITSW community, not legal advice.';

/**
 * Builds Terms & Community Guidelines sections using verified policy constants and support email.
 */
export function buildTermsSections() {
  return [
    {
      id: 'eligibility',
      title: '1. Who Can Use UniX',
      items: [
        'UniX is open only to verified @kitsw.ac.in student accounts.',
        'Each student account is tied to one roll number, which must match the local part of your @kitsw.ac.in email address at registration.',
      ],
    },
    {
      id: 'platform-role',
      title: '2. What UniX Is',
      items: [
        'UniX is a campus platform connecting KITSW students to buy, sell, rent, and swap calculators, drafting kits, electronics, and academic items.',
        'UniX does not process payments, hold deposits, or take custody of items. All payments, deposits, and handoffs are arranged directly between students.',
      ],
    },
    {
      id: 'rental-rules',
      title: '3. Rental Rules & Consequences',
      items: [
        `Accepted requests expire automatically if not started within ${RENT_ACCEPT_EXPIRY_HOURS} hours for rentals, or ${SELL_SWAP_ACCEPT_EXPIRY_DAYS} days for buy/swap listings.`,
        `Handoff and return use mutual 6-digit verification codes. Entering ${CODE_MAX_ATTEMPTS} incorrect codes locks verification for ${CODE_LOCK_MINUTES} minutes.`,
        `If the fallback manual flow is used, an owner-marked handoff auto-starts the lease after ${AUTO_START_HOURS} hours without borrower confirmation, and an undisputed manual return auto-completes after ${AUTO_COMPLETE_HOURS} hours.`,
        `A borrower's account is frozen from submitting new requests if a mutually confirmed rental stays overdue for more than ${FREEZE_AFTER_OVERDUE_HOURS} hours, or upon reaching ${CHRONIC_LATE_THRESHOLD} or more late rentals in a rolling ${CHRONIC_LATE_WINDOW_DAYS}-day window (triggering a ${CHRONIC_FREEZE_DAYS}-day freeze).`,
        'Leases that started automatically without borrower confirmation do not count toward account freezes.',
        'A freeze never prevents you from logging in, returning borrowed items, or responding as a listing owner.',
      ],
    },
    {
      id: 'prohibited',
      title: '4. Prohibited Listings & Behaviour',
      items: [
        'Do not post illegal, dangerous, or campus-prohibited items.',
        'Do not post fake, duplicate, or misleading listings.',
        'Do not harass, threaten, or abuse other students.',
        "Do not share another student's phone number or email outside an active transaction.",
        'Do not attempt to bypass 6-digit verification codes, campus email verification, or account freezes.',
      ],
    },
    {
      id: 'safety',
      title: '5. Campus Safety',
      items: [
        'Meet in well-lit, public campus areas when inspecting, handing over, or returning items.',
        'Verify the condition of the item together before confirming the 6-digit handoff or return code.',
      ],
    },
    {
      id: 'moderation',
      title: '6. Moderation & Reporting',
      items: [
        'UniX administrators may manually remove listings or suspend accounts that violate these guidelines.',
        `To report a listing or student, email ${SUPPORT_EMAIL} with the listing link and details. Responses are best-effort, with no guaranteed response time or SLA.`,
      ],
    },
  ];
}

/**
 * Builds Privacy Policy sections grounded in the data flows and processors present in code.
 */
export function buildPrivacySections() {
  return [
    {
      id: 'collected',
      title: '1. Information We Collect & Why',
      items: [
        'Account details: your @kitsw.ac.in email address, roll number, full name, password (stored strictly as a BCrypt hash, never plaintext), and optional WhatsApp phone number (required before submitting or accepting a transaction).',
        'Listings & photos: item titles, descriptions, categories, prices or swap preferences, and uploaded listing images.',
        'Push notification subscriptions: browser push endpoint URL and encryption keys (p256dh and auth) only if you choose to enable Web Push notifications.',
        'Browser storage: your login token is stored in localStorage and as an HttpOnly cookie to keep you signed in; localStorage also remembers whether onboarding tips or the install banner were dismissed.',
        'Analytics: Google Analytics 4 (GA4) tracks product events through a strict client-side allowlist. Emails, phone numbers, verification codes, and auth tokens are never sent, and search queries are sanitized to redact emails and phone numbers.',
      ],
    },
    {
      id: 'visibility',
      title: '2. Who Sees Your Information',
      items: [
        "Listings show the owner's full name.",
        "An owner's @kitsw.ac.in email address is visible on listings only to logged-in students; visitors who are not signed in see only active listings and no owner email.",
        'WhatsApp phone numbers never appear on public listings. They are shared mutually only between the two parties while a transaction is active (ACCEPTED, ACTIVE_LEASE, OVERDUE, or RETURN_PENDING for rentals; ACCEPTED for buy/swap) and hidden again once the transaction ends.',
      ],
    },
    {
      id: 'processors',
      title: '3. Infrastructure & Third-Party Services',
      items: [
        'Oracle Cloud Infrastructure (OCI): hosts the backend server, Oracle Autonomous Database, and OCI Email Delivery for OTPs, password resets, and due-date reminders.',
        'Cloudflare: serves the web app via Cloudflare Pages and stores listing photos in Cloudflare R2.',
        'Google Analytics (GA4): receives allowlisted, PII-filtered usage events.',
        'Browser Push Services (such as Google FCM, Mozilla, Apple, or Windows): receive notification payloads only if you enable Web Push notifications.',
      ],
    },
    {
      id: 'requests',
      title: '4. Corrections & Account Deletion',
      items: [
        `To request a correction to your account details or deletion of your account data, email ${SUPPORT_EMAIL} from your campus address. Requests are handled manually.`,
      ],
    },
  ];
}
