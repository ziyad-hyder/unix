import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DISPLAY_TZ, formatDateTime, formatRelativeTime, formatDuration, formatAutoCompleteRemaining, getTimeRemaining } from './time.js';

describe('time.js test suite', () => {
  describe('DISPLAY_TZ', () => {
    test('is Asia/Kolkata', () => {
      assert.strictEqual(DISPLAY_TZ, 'Asia/Kolkata');
    });
  });

  describe('formatDateTime', () => {
    test('formats timestamp in Asia/Kolkata with explicit IST: 28 Oct 2026, 5:45 pm IST', () => {
      // 12:15 UTC is 17:45 (5:45 pm) IST
      const iso = '2026-10-28T12:15:00Z';
      assert.strictEqual(formatDateTime(iso), '28 Oct 2026, 5:45 pm IST');
    });

    test('timestamp crossing midnight IST vs UTC (2026-10-21T19:00:00Z -> 22 Oct 2026, 12:30 am IST)', () => {
      // 19:00 UTC on 21 Oct is 00:30 (12:30 am) IST on 22 Oct
      const iso = '2026-10-21T19:00:00Z';
      const formatted = formatDateTime(iso);
      assert.strictEqual(formatted, '22 Oct 2026, 12:30 am IST');
      assert.ok(formatted.includes('22 Oct'));
      assert.ok(formatted.includes('12:30 am IST'));
    });

    test('handles null, undefined, and empty string gracefully', () => {
      assert.strictEqual(formatDateTime(null), '');
      assert.strictEqual(formatDateTime(undefined), '');
      assert.strictEqual(formatDateTime(''), '');
    });
  });

  describe('formatDuration', () => {
    test('exactly 7 days', () => {
      const ms = 7 * 24 * 60 * 60 * 1000;
      assert.strictEqual(formatDuration(ms), '7 days');
    });

    test('6 days 23h 59m rounds up to 7 days', () => {
      const ms = (6 * 24 + 23) * 60 * 60 * 1000 + 59 * 60 * 1000;
      assert.strictEqual(formatDuration(ms), '7 days');
    });

    test('exactly 24h shows 1 day', () => {
      const ms = 24 * 60 * 60 * 1000;
      assert.strictEqual(formatDuration(ms), '1 day');
    });

    test('23h10m shows hours and minutes (not rounded to 1 day)', () => {
      const ms = (23 * 60 + 10) * 60 * 1000;
      assert.strictEqual(formatDuration(ms), '23 hours 10 minutes');
    });

    test('1 day 1 hour', () => {
      const ms = 25 * 60 * 60 * 1000;
      assert.strictEqual(formatDuration(ms), '1 day 1 hour');
    });

    test('2 days 3 hours', () => {
      const ms = (2 * 24 + 3) * 60 * 60 * 1000;
      assert.strictEqual(formatDuration(ms), '2 days 3 hours');
    });

    test('90 minutes', () => {
      const ms = 90 * 60 * 1000;
      assert.strictEqual(formatDuration(ms), '1 hour 30 minutes');
    });

    test('5 hours 20 minutes', () => {
      const ms = (5 * 60 + 20) * 60 * 1000;
      assert.strictEqual(formatDuration(ms), '5 hours 20 minutes');
    });

    test('45 minutes', () => {
      const ms = 45 * 60 * 1000;
      assert.strictEqual(formatDuration(ms), '45 minutes');
    });

    test('1 minute', () => {
      const ms = 60 * 1000;
      assert.strictEqual(formatDuration(ms), '1 minute');
    });

    test('59 seconds', () => {
      const ms = 59 * 1000;
      assert.strictEqual(formatDuration(ms), 'less than a minute');
    });

    test('0', () => {
      assert.strictEqual(formatDuration(0), 'less than a minute');
    });

    test('negative (overdue by 1 day 4 hours)', () => {
      const ms = -(28 * 60 * 60 * 1000);
      assert.strictEqual(formatDuration(ms), 'overdue by 1 day 4 hours');
    });

    test('negative (overdue by 1 day)', () => {
      const ms = -(24 * 60 * 60 * 1000);
      assert.strictEqual(formatDuration(ms), 'overdue by 1 day');
    });

    test('null and NaN return empty string', () => {
      assert.strictEqual(formatDuration(null), '');
      assert.strictEqual(formatDuration(NaN), '');
    });
  });

  describe('formatAutoCompleteRemaining', () => {
    const baseNow = new Date('2026-10-25T12:00:00Z').getTime();

    test('calculates remaining time when deadline is in the future', () => {
      // Returned 24 hours ago, 48h policy -> 24 hours remaining -> 1 day
      const returnedAt = new Date(baseNow - 24 * 3600000).toISOString();
      assert.strictEqual(
        formatAutoCompleteRemaining(returnedAt, baseNow, 48),
        'auto-completes in 1 day'
      );
    });

    test('calculates remaining hours and minutes under 24 hours', () => {
      // Returned 46 hours ago, 48h policy -> 2 hours remaining
      const returnedAt = new Date(baseNow - 46 * 3600000).toISOString();
      assert.strictEqual(
        formatAutoCompleteRemaining(returnedAt, baseNow, 48),
        'auto-completes in 2 hours'
      );

      // Returned 47 hours and 15 mins ago -> 45 minutes remaining
      const returnedAtMins = new Date(baseNow - (47 * 3600000 + 15 * 60000)).toISOString();
      assert.strictEqual(
        formatAutoCompleteRemaining(returnedAtMins, baseNow, 48),
        'auto-completes in 45 minutes'
      );
    });

    test('returns "Completing shortly" when deadline has passed', () => {
      // Returned 49 hours ago -> overdue by 1 hour
      const returnedAt = new Date(baseNow - 49 * 3600000).toISOString();
      assert.strictEqual(
        formatAutoCompleteRemaining(returnedAt, baseNow, 48),
        'Completing shortly'
      );
    });

    test('returns "Completing shortly" when exact deadline is reached', () => {
      // Returned exactly 48 hours ago
      const returnedAt = new Date(baseNow - 48 * 3600000).toISOString();
      assert.strictEqual(
        formatAutoCompleteRemaining(returnedAt, baseNow, 48),
        'Completing shortly'
      );
    });

    test('handles missing or invalid timestamps gracefully', () => {
      assert.strictEqual(
        formatAutoCompleteRemaining(null, baseNow, 48),
        'auto-completes in 48h'
      );
      assert.strictEqual(
        formatAutoCompleteRemaining(undefined, baseNow, 48),
        'auto-completes in 48h'
      );
      assert.strictEqual(
        formatAutoCompleteRemaining('invalid-date', baseNow, 48),
        'auto-completes in 48h'
      );
    });
  });

  describe('formatRelativeTime', () => {
    const now = new Date('2026-10-28T12:00:00Z').getTime();

    test('buckets: just now, minutes, hours, days', () => {
      assert.strictEqual(formatRelativeTime(now - 30 * 1000, now), 'just now');
      assert.strictEqual(formatRelativeTime(now - 5 * 60000, now), '5m ago');
      assert.strictEqual(formatRelativeTime(now - 3 * 3600000, now), '3h ago');
      assert.strictEqual(formatRelativeTime(now - 2 * 86400000, now), '2d ago');
    });

    test('7+ days falls back to IST date', () => {
      assert.strictEqual(formatRelativeTime('2026-10-10T12:00:00Z', now), '10 Oct 2026');
    });

    test('future timestamps and bad input', () => {
      assert.strictEqual(formatRelativeTime(now + 60000, now), 'just now');
      assert.strictEqual(formatRelativeTime(null, now), '');
      assert.strictEqual(formatRelativeTime('nope', now), '');
    });
  });
});

describe('getTimeRemaining (shared Due in / Overdue by text)', () => {
  const MIN = 60 * 1000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  // Reported case: due 31 Dec 2026 12:18 am IST = 2026-12-30T18:48:00Z
  const dueIso = '2026-12-30T18:48:00Z';
  const due = new Date(dueIso).getTime();

  test('exactly 24h -> Due in 1 day', () => {
    assert.deepStrictEqual(getTimeRemaining(dueIso, due - DAY), { overdue: false, text: 'Due in 1 day' });
  });

  test('23h59m -> Due in 23 hours 59 minutes (no round-up to 24 hours)', () => {
    assert.strictEqual(getTimeRemaining(dueIso, due - (23 * HOUR + 59 * MIN)).text, 'Due in 23 hours 59 minutes');
  });

  test('23h59m30s rounds down, not up to "24 hours"', () => {
    assert.strictEqual(getTimeRemaining(dueIso, due - (DAY - 30 * 1000)).text, 'Due in 23 hours 59 minutes');
  });

  test('24h01m -> Due in 1 day (no jump to "1 day 1 hour")', () => {
    assert.strictEqual(getTimeRemaining(dueIso, due - (DAY + MIN)).text, 'Due in 1 day');
    assert.strictEqual(getTimeRemaining(dueIso, due - (DAY + 1000)).text, 'Due in 1 day');
  });

  test('25h -> Due in 1 day 1 hour; 2d 3h 59m -> 2 days 3 hours', () => {
    assert.strictEqual(getTimeRemaining(dueIso, due - 25 * HOUR).text, 'Due in 1 day 1 hour');
    assert.strictEqual(getTimeRemaining(dueIso, due - (2 * DAY + 3 * HOUR + 59 * MIN)).text, 'Due in 2 days 3 hours');
  });

  test('under 1 hour shows minutes; under 1 minute shows less than a minute', () => {
    assert.strictEqual(getTimeRemaining(dueIso, due - (59 * MIN + 59 * 1000)).text, 'Due in 59 minutes');
    assert.strictEqual(getTimeRemaining(dueIso, due - 1 * MIN).text, 'Due in 1 minute');
    assert.strictEqual(getTimeRemaining(dueIso, due - 30 * 1000).text, 'Due in less than a minute');
  });

  test('just overdue', () => {
    assert.deepStrictEqual(getTimeRemaining(dueIso, due), { overdue: true, text: 'Overdue by less than a minute' });
    assert.deepStrictEqual(getTimeRemaining(dueIso, due + 1000), { overdue: true, text: 'Overdue by less than a minute' });
    assert.strictEqual(getTimeRemaining(dueIso, due + 2 * MIN + 59 * 1000).text, 'Overdue by 2 minutes');
  });

  test('many days overdue', () => {
    assert.strictEqual(getTimeRemaining(dueIso, due + 10 * DAY + 5 * HOUR + 30 * MIN).text, 'Overdue by 10 days 5 hours');
    assert.strictEqual(getTimeRemaining(dueIso, due + 1 * DAY).text, 'Overdue by 1 day');
  });

  test('two clocks a few seconds apart around the 24h mark give the same text', () => {
    const a = getTimeRemaining(dueIso, due - DAY - 5000).text; // stale clock
    const b = getTimeRemaining(dueIso, due - DAY + 5000).text; // fresh clock
    assert.strictEqual(a, 'Due in 1 day');
    assert.strictEqual(b, 'Due in 23 hours 59 minutes');
    // Same `now` -> identical output, which is how the cards now call it.
    assert.deepStrictEqual(getTimeRemaining(dueIso, due - DAY), getTimeRemaining(dueIso, due - DAY));
  });

  test('time zone: IST-offset and UTC forms of the same instant agree', () => {
    const now = due - 3 * HOUR;
    assert.deepStrictEqual(getTimeRemaining('2026-12-31T00:18:00+05:30', now), getTimeRemaining(dueIso, now));
    assert.deepStrictEqual(getTimeRemaining(new Date(due), now), getTimeRemaining(dueIso, now));
    assert.strictEqual(getTimeRemaining(dueIso, now).text, 'Due in 3 hours');
  });

  test('missing or invalid dueAt -> null', () => {
    assert.strictEqual(getTimeRemaining(null, due), null);
    assert.strictEqual(getTimeRemaining('', due), null);
    assert.strictEqual(getTimeRemaining('not a date', due), null);
  });
});
