# UniX

Campus marketplace for KITSW students to rent, buy or swap calculators, drafting kits and lab equipment. Access is limited to verified `@kitsw.ac.in` accounts.

**Live: [unix.ziyadhyder.dev](https://unix.ziyadhyder.dev)**

![Marketplace feed](docs/feed.png)

<p>
  <img src="docs/transaction-owner.png" width="39%" alt="Owner view: return verification code on an active lease" />
  <img src="docs/transaction-borrower.png" width="39%" alt="Borrower view: entering the return code" />
  <img src="docs/mobile.png" width="18%" alt="Mobile view" />
</p>

---

## Overview

Engineering students buy calculators, drafting kits and lab components that go unused after a semester or two. UniX lets verified students list these items for rent, sale or swap. Rentals are tracked from request to return: possession is confirmed with codes, a scheduler enforces due dates, and late returns have defined consequences.

---

## Rentals

Each rental moves through a 9-state machine: `PENDING`, `ACCEPTED`, `ACTIVE_LEASE`, `OVERDUE`, `RETURN_PENDING`, `COMPLETED`, `REJECTED`, `CANCELLED` and `EXPIRED`. The backend rejects invalid transitions; for example, a borrower can't cancel once the owner has recorded the handover, so nobody can keep an item without a lease. A background scheduler marks overdue leases, sends reminders and expires stale requests.

```
PENDING -> ACCEPTED -(handoff code)-> ACTIVE_LEASE -(return code)-> COMPLETED
                                          |
                                          v
                                       OVERDUE -(return code)-> COMPLETED
```

### Handoff and return codes

Neither party can change a rental's state alone. Mutual 6-digit codes confirm possession at pickup and drop-off. The borrower shows a handoff code to the owner at pickup, and the owner shows a return code to the borrower at drop-off.

Codes are derived with HMAC-SHA256 from a server secret and the transaction id, so none are stored. Comparison is constant-time, and repeated failures trigger a temporary lockout. A "Can't use a code?" fallback covers dead phones, and each lease records which method started it (`CODE`, `BORROWER_CONFIRM` or `AUTO`).

### Late-return penalties

A lease that stays overdue for 72 hours freezes the borrower's account, but only if both parties confirmed the lease. Leases that started automatically after an owner's unilateral handoff are excluded, and their overdue reminders simply ask for the item back, with no warning about restrictions or a freeze. A freeze blocks new requests. Login, returns and owner actions keep working.

### Contact reveal

WhatsApp numbers never appear on listings. They are revealed to both parties only while a transaction is in an active state, and hidden again when it ends. Phone numbers are prompted contextually (missing numbers return `PHONE_REQUIRED`, presenting an "Add WhatsApp number" button) and normalized to E.164 (+91).

### Onboarding

New students get short, contextual guidance instead of a manual. Four helper topics cover the welcome screen, the marketplace, listing an item and the transactions hub. Each opens automatically once, the first time it is relevant, and can be reopened any time from the "How it works" button. Welcome opens on first visit, Listing opens before the first "List an Item", and Transactions opens on the first visit to that tab.

The copy is generated from the same policy constants the app enforces (`policy.js`), so the numbers it quotes, such as the overdue freeze window and the code lockout, cannot drift from the real rules. Whether a topic was already shown is stored per device in `localStorage`; if storage is unavailable, nothing auto-opens.

### Push notifications

Real-time push notifications keep students informed throughout the transaction lifecycle, even when the browser is closed. Automated triggers alert parties when new requests arrive, requests are accepted or expired, pickup codes are ready, rental periods start, returns are due (24-hour and 2-hour warnings), items become overdue, or returns are verified. Critical events (such as receipt confirmation, overdue warnings, and return confirmations) automatically send an email backup. Subscriptions are managed per device and can be toggled anytime from the user profile.

---

## Signing up

Sign-up uses your official campus email, and your roll number must match its first part (for `b24cs052@kitsw.ac.in`, the roll number is `B24CS052`). Roll numbers follow the KITSW format: a letter, the two-digit year, a two- or three-letter branch code and three digits, such as `B24CS052` or `B24CSM001`. Lateral-entry roll numbers ending in `L` (for example `B25CS325L`) are accepted too. Email addresses with a `+` alias are not accepted, so each student gets exactly one account.

---

## Account recovery

Forgotten passwords are recovered from the sign-in screen in three steps: enter your roll number (or campus email), receive a six-digit reset code in your official `@kitsw.ac.in` inbox, then choose and confirm a new password.

- **Campus email only**: reset codes are delivered exclusively to the official campus mailbox tied to the account, so recovery stays inside the verified student community.
- **Security cooldowns**: repeat code requests are throttled with a visible countdown, and repeated incorrect code entries temporarily lock the code. Guessing a code is not viable, and the wait is shown rather than hidden.
- **Friendly wait messages**: sign-in, sign-up and recovery requests are rate-limited. If you hit a limit, the app tells you how long to wait ("Please try again in 3 minutes") instead of showing a generic error. If the day's sign-up email capacity runs out, the app says so plainly and tells you when to try again.
- **Masked confirmation**: the screen echoes only a partially masked campus address (`b2****52@kitsw.ac.in`), confirming the destination without printing the full address.
- **Accessible by design**: the dialog traps focus, closes on `Esc`, restores focus to the "Forgot password?" trigger, and announces each step and status message to screen readers.
- **Straight back to sign-in**: a successful reset closes the dialog and returns you immediately to the sign-in form with a confirmation notice, ready to log in with the new password.

---

## Technical challenges

### Cross-site auth on iOS Safari

The frontend (Cloudflare Pages) and the API are on different domains. Even with `SameSite=None; Secure`, WebKit's tracking prevention blocks the session cookie. The API now also returns the JWT in the login response body, and an Axios interceptor sends it as `Authorization: Bearer`. The Bearer token is kept in localStorage for iOS ITP compatibility, so it is readable by any XSS (mitigated by React auto-escaping and no user-HTML rendering); the HttpOnly cookie remains the fallback. The backend checks the header first and falls back to the cookie.

### Memory limits and hosting

The API originally ran on a 1 GB Oracle Cloud VM, which required strict memory tuning to prevent OOM faults (heap, metaspace, code cache, thread stacks, serial GC, swapfile, and a 30 MB-capped Python watchdog). On 2026-12-07 it migrated to a 12 GB `VM.Standard.A1.Flex` VM (`unix-prod-vnic`) with relaxed JVM limits, while keeping the watchdog in place.

### Concurrent accepts

Two students can accept the same listing at the same moment. Optimistic locking on the listing lets exactly one request win, and the other sees a plain "someone else updated this, refresh and try again" message instead of a server error. Oversized photos get a clear "too large" message too.

Requests are made on a listing's current terms, so while any request is pending the owner can still fix the title, description, category or photo, but can't change the type, price, rental rate, rental period or deposit underneath it. Once a request is accepted or the item is out on rent, the listing is locked for editing until the deal is finished. Closing a listing goes through delete, which declines pending requests and tells the requesters.

### Image uploads

Photos are compressed client-side on a canvas, then uploaded to Cloudflare R2 through the S3-compatible API. Images never touch the database. Every photo is then processed on the server: oversized images are refused with a clear message, and the rest are resized and re-saved as JPEGs, which removes hidden metadata such as the GPS location your phone camera may have recorded.

### PWA installation and edge deploy cache-busting

UniX runs as an installable Progressive Web App (PWA) with a standalone app shell. Handling installation across mobile ecosystems required two distinct paths:
- On Chromium browsers (Android, Chrome, Edge), the app captures `beforeinstallprompt` and renders an install card triggering the native prompt.
- On iOS Safari (WebKit), where `beforeinstallprompt` is not supported, the banner automatically detects the platform and provides concise inline guidance ("Tap Share, then 'Add to Home Screen'").

To prevent students from holding stale caches after deployments, the Service Worker keys its Workbox `cacheId` and runtime cache names directly to the Cloudflare Pages commit SHA (`CF_PAGES_COMMIT_SHA`). Deployments automatically invalidate and prune obsolete caches on activation without manual version bumps. API caching is limited to public GET `/api/listings`; auth, users, transactions and push routes are never cached, and caches are cleared on logout.

### Schema migrations

Flyway versioned migrations run at startup, so production schema changes are applied the same way as local ones.

---

## Stack

| Part | Technology |
| :--- | :--- |
| Frontend | React 18, Vite 5, React Router 6, Axios, Tailwind CSS 3, Lucide icons, Inter, Vite PWA (Workbox 7) |
| Backend (private repo) | Spring Boot 3, Java 21, Spring Security 6, JPA/Hibernate, Flyway |
| Data and storage | Oracle Autonomous Database 19c (mTLS), Cloudflare R2 |
| Hosting | Cloudflare Pages (frontend), Oracle Cloud free VM with Nginx, systemd and Let's Encrypt (API) |
| Push notifications | Web Push API, Service Worker push events |
| Email | OCI Email Delivery SMTP (`mail.ziyadhyder.dev`) for OTPs, password resets, overdue reminders and handover/return confirmations |

---

## Frontend

Lease cards show a live countdown and switch to overdue styling when time runs out. A transaction renders different actions and codes depending on whether the viewer is the owner or the borrower. Tested on iOS Safari and Android Chrome.

The My Transactions hub organizes incoming and outgoing requests into three priority tiers: **Needs Action** (actionable items with live counter badges on the navigation tab), **In Progress** (active leases with countdowns and pickup/return verification codes), and a collapsible **History** section for terminal transactions (`COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED`). To avoid the jarring effect of cards disappearing instantly when completed or cancelled, newly closed transactions are pinned for 6 seconds with a calm/neutral status notice before transitioning to History.

Modal workflows (item creation, editing, detail inspection, profile settings and the onboarding helpers) use a centralized `useModalA11y` hook enforcing a top-of-stack focus trap, ref-counted body scroll locking, and Esc key dismissal. Background silent polling refreshes transactions every 20 seconds while active, guarded by request sequence counters to prevent stale responses from overwriting newer state. Destructive actions use a dedicated `ConfirmDialog` modal, and an application-wide `ErrorBoundary` catches unexpected client faults gracefully.

Listing cards fall back to a category icon when an item has no photo or its image fails to load, so the grid stays even. Timestamps on cards are relative ("2h ago") with the full IST time on hover. Secondary text meets contrast guidelines, and animations respect `prefers-reduced-motion`.

UniX is fully installable as a standalone PWA on mobile and desktop devices. A smart, non-intrusive install banner detects current display mode, hides permanently if already running standalone, respects 7-day timed dismissals, and unmounts immediately upon installation. Public `/terms` and `/privacy` routes (backed by `public/_redirects` and a Service Worker `NavigationRoute` fallback) document campus guidelines, code-derived policy limits, data handling, and the `unix@ziyadhyder.dev` support contact, linked from the footer and sign-up notice.

Styling uses a custom palette called Inception: `#173541` (primary), `#557C86` (slate), `#FAFAF8` (canvas). Inter for text, monospace for verification codes. Privacy-conscious usage telemetry (GA4) uses client-side allowlisting to map user journeys without ever transmitting phone numbers, verification codes, or personal query text. 159 unit tests cover transaction state transitions, cancel eligibility, error messages and wait countdowns, priority request grouping, terminal pinning, time and relative-time formatting, onboarding content and seen-state, legal/support constants, countdown calculations, PWA standalone detection, platform-specific install rules, label enums, pagination merge, phone normalization, policy constants, web push utilities, password reset analytics, and analytics guardrails (`npm test`).

### Brand identity

The UniX mark is called "The Instrument". It is an engineering drafting compass reduced to its two legs and a central pivot. It references equipment every engineering student recognizes, so it avoids generic e-commerce icons and fintech exchange arrows.

The pivot has two readings: a single origin splitting into two paths (the point of exchange), and one campus supplying different tools to its members. The Inception palette above is part of the same identity. Brand assets (SVG marks, logo lockups, apple touch icons, favicons and a full-bleed maskable icon for Android) are in `public/` and `src/assets/`.

---

## Run locally

Requires Node.js 18+ and npm 9+.

```bash
npm install
echo "VITE_API_URL=http://localhost:8080" > .env.local
npm run dev
```

Open `http://localhost:5173`. `VITE_API_URL` is the only client-side variable. The backend is in a private repo, so a local run needs an API at that URL. Production build: `npm run build` (output in `dist/`). Run tests: `npm test`.

---

## Lessons learned

1. An Axios instance without a `baseURL` calls the static host's own domain and returns confusing `405` errors. Set `VITE_API_URL` explicitly.
2. `SameSite=None; Secure` is insufficient on mobile WebKit. Cross-site sessions need a second path such as a bearer header.
3. `-Xmx` caps only the heap. Metaspace, thread stacks and the JIT cache sit outside it and add up on a small VM.
4. A penalty clock started by one party's unilateral action causes disputes. Requiring confirmation from both sides, with a fallback, was simpler than adding more buttons.
5. PWA installation behaves differently across mobile browsers. Chromium supports programmatic prompts, but iOS Safari requires inline manual instructions. Using a 7-day timed dismissal window in storage respects user dismissals without permanently suppressing installation for interested users.
6. Web push subscriptions are tied to individual browsers, not accounts. Supporting multiple endpoints per user and automatically pruning stale subscriptions on HTTP 410 (Gone) keeps notification delivery reliable across devices.
7. Inline callbacks and derived objects in `useEffect` deps reset modal state on every parent render; key effects on ids and keep callbacks in refs.
8. Instant list transitions on terminal events feel like card deletion: Automatically moving items to a collapsed history section immediately after an action removes the success message and completion confirmation before the user can read it. Pinning newly terminal cards for a brief grace window with a clear status notice preserves visual continuity.

---

## Author

Built by [Ziyad Hyder](https://ziyadhyder.dev) (CSE, KITS Warangal), creator of [KITS One](https://ziyadhyder.dev/kits-one).

UniX is launching officially at KITSW with the backing of C-I2RE.

The backend is in a private repo; walkthroughs available on request.

All rights reserved.