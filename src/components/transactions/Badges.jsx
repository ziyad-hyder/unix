import React, { useState, useEffect } from 'react';
import { Clock, AlertCircle } from 'lucide-react';
import { getTimeRemaining, formatAutoCompleteRemaining } from '../../utils/time';
import { transactionStatusLabel } from '../../utils/labels';
import { AUTO_COMPLETE_HOURS } from '../../utils/policy';

// Colours per status. Labels come from transactionStatusLabel() in utils/labels.js.
export const STATUS_CLASSES = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  ACCEPTED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  ACTIVE_LEASE: 'bg-sky-50 text-sky-800 border-sky-200',
  OVERDUE: 'bg-red-50 text-red-800 border-red-200',
  RETURN_PENDING: 'bg-purple-50 text-purple-800 border-purple-200',
  COMPLETED: 'bg-stone-100 text-stone-700 border-stone-300',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-stone-100 text-stone-600 border-stone-200',
  EXPIRED: 'bg-stone-100 text-stone-600 border-stone-200',
};

export function StatusBadge({ status }) {
  const className = STATUS_CLASSES[status] || 'bg-stone-100 text-stone-700 border-stone-200';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-tight text-[10px] font-bold tracking-wide border ${className}`}
    >
      {transactionStatusLabel(status)}
    </span>
  );
}

export function useMinuteTicker() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * Deadline badge. Pass the card's shared `now` so every badge on a card (and the page) reads the
 * same clock; without it each badge would capture its own mount time and could disagree.
 */
export function CountdownBadge({ req, now: nowProp }) {
  const tickerNow = useMinuteTicker();
  const now = nowProp ?? tickerNow;
  if (!req) return null;
  const { status } = req;

  if (status === 'RETURN_PENDING' && !req.disputed && req.returnedAt) {
    const text = formatAutoCompleteRemaining(req.returnedAt, now, AUTO_COMPLETE_HOURS);
    const displayText = text === 'Completing shortly' ? 'Completing shortly' : `Auto-completes in ${text.replace('auto-completes in ', '')}`;
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-tight text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
        <Clock className="w-3 h-3 text-emerald-600" />
        <span>{displayText}</span>
      </span>
    );
  }

  if (status !== 'ACTIVE_LEASE' && status !== 'OVERDUE') return null;
  const remaining = getTimeRemaining(req.dueAt, now);
  if (!remaining) return null;

  if (!remaining.overdue && status === 'ACTIVE_LEASE') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-tight text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
        <Clock className="w-3 h-3 text-sky-600" />
        <span>{remaining.text}</span>
      </span>
    );
  }

  // Past the deadline, or the server already says OVERDUE (client clock behind the server's).
  const text = remaining.overdue ? remaining.text : 'Overdue';
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-tight text-[10px] font-bold bg-red-50 text-red-800 border border-red-200">
      <AlertCircle className="w-3 h-3 text-red-600" />
      <span>{text}</span>
    </span>
  );
}
