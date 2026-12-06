/**
 * Onboarding helper content and "seen" persistence for UniX.
 * Policy numbers come from policy.js so the wording never drifts from the backend rules.
 */
import {
  AUTO_COMPLETE_HOURS,
  FREEZE_AFTER_OVERDUE_HOURS,
  CODE_LOCK_MINUTES,
  CODE_MAX_ATTEMPTS,
} from './policy.js';
import { formatDuration } from './time.js';

const SEEN_PREFIX = 'unix_onboarding_seen_';
const HOUR_MS = 3600 * 1000;

export const ONBOARDING_TOPICS = {
  WELCOME: 'welcome',
  MARKETPLACE: 'marketplace',
  LISTING: 'listing',
  TRANSACTIONS: 'transactions',
};

/**
 * Returns the content for a topic, or null if unknown.
 * Returns { title, intro?, groups: [{ label?, numbered, items: [{ heading, text, subItems? }] }], tips?: string[], cta? }
 * Topics may be authored with a plain `steps` list, which is normalised into one numbered group.
 */
export function getOnboardingTopic(topicId) {
  const freezeWindow = formatDuration(FREEZE_AFTER_OVERDUE_HOURS * HOUR_MS);

  const topics = {
    [ONBOARDING_TOPICS.WELCOME]: {
      title: 'Welcome to UniX',
      intro:
        'UniX is the campus marketplace where KITSW students rent, buy and swap calculators, drafting kits and lab equipment.',
      steps: [
        {
          heading: 'Find what you need',
          text: 'Filter by category or type, or search by name.',
        },
        {
          heading: 'Request an item, or list your own',
          text: 'Owners are notified of every request and can accept or decline.',
        },
        {
          heading: 'Meet on campus',
          text: 'Exchange in person. Rentals use 6-digit codes at pickup and return, so both sides stay protected.',
        },
      ],
      tips: [
        'UniX is open to verified @kitsw.ac.in accounts only. Your WhatsApp number never appears on listings. It is shared with the other person only while a transaction is active.',
      ],
      cta: 'Get started',
    },

    [ONBOARDING_TOPICS.MARKETPLACE]: {
      title: 'How the Marketplace works',
      steps: [
        {
          heading: 'Find an item',
          text: 'Use the category chips and the type filter, or search by name.',
          subItems: [
            'Rent: borrow it for a period and return it.',
            'Buy: pay the owner and keep it.',
            'Swap: trade it for something the owner has asked for.',
          ],
        },
        {
          heading: 'Open a listing',
          text: 'Tap a card to see the full terms, pricing and owner. For rentals, check the rate and deposit first.',
        },
        {
          heading: 'Send a request',
          text: 'You need a WhatsApp number on your profile to request. The owner is notified and can accept or decline.',
        },
        {
          heading: 'Coordinate and meet',
          text: 'Once a request is accepted, both of you can see each other\'s WhatsApp number to arrange a meeting on campus.',
        },
      ],
      tips: [
        `A rental that stays overdue for ${freezeWindow} freezes your account. You can\'t send new requests until the item is returned.`,
      ],
    },

    [ONBOARDING_TOPICS.LISTING]: {
      title: 'Listing an item',
      steps: [
        {
          heading: 'Choose a type',
          text: 'Pick how you want to give the item away.',
          subItems: [
            'Rent: set a rate and a period. A refundable deposit is optional.',
            'Sell: set a price.',
            'Swap: describe what you would like in return.',
          ],
        },
        {
          heading: 'Describe it clearly',
          text: 'Mention the model, the condition and what is included, such as the case or cables.',
        },
        {
          heading: 'Add a photo',
          text: 'Optional, one image. It is compressed automatically and helps others judge the condition at a glance.',
        },
        {
          heading: 'Respond to requests',
          text: 'You are notified when someone requests your item. Accept or decline from My Transactions.',
        },
      ],
      tips: [
        'You can edit or remove a listing from its detail view. A listing with an accepted or ongoing request can\'t be deleted.',
      ],
      cta: 'Continue',
    },

    [ONBOARDING_TOPICS.TRANSACTIONS]: {
      title: 'How My Transactions works',
      groups: [
        {
          label: 'Your sections',
          numbered: false,
          items: [
            {
              heading: 'Needs Action',
              text: 'Requests waiting on you, such as accepting an incoming request or confirming a handoff. The badge on the tab shows how many.',
            },
            {
              heading: 'In Progress',
              text: 'Active rentals with live countdowns and your verification codes.',
            },
            {
              heading: 'History',
              text: 'Completed, cancelled, rejected and expired transactions are collected at the bottom.',
            },
          ],
        },
        {
          label: 'Rentals, step by step',
          numbered: true,
          items: [
            {
              heading: 'Pickup',
              text: 'The borrower shows their 6-digit code and the owner enters it. The rental starts once it is verified.',
            },
            {
              heading: 'Return',
              text: 'The owner shows their 6-digit code and the borrower enters it. That completes the rental.',
            },
            {
              heading: 'No code available?',
              text: 'Use the manual option on the card.',
              subItems: [
                'Manual handover: the owner marks the item as handed over, and the rental starts when the borrower confirms receipt.',
                `Manual return: it completes when the owner confirms, or automatically after ${AUTO_COMPLETE_HOURS} hours.`,
              ],
            },
          ],
        },
        {
          label: 'Buy and Swap',
          numbered: false,
          items: [
            {
              heading: 'Complete in person',
              text: 'Meet the other student, then the owner taps Complete Exchange.',
            },
          ],
        },
      ],
      tips: [
        `Entering a wrong code ${CODE_MAX_ATTEMPTS} times locks code entry for ${CODE_LOCK_MINUTES} minutes.`,
        `A rental overdue for ${freezeWindow} freezes the borrower\'s account for new requests, but only when both sides confirmed the rental. Returns and owner actions keep working.`,
        'Turn on notifications in your Profile to get alerts for new requests and due dates.',
      ],
    },
  };

  const topic = topics[topicId];
  if (!topic) return null;
  // Normalise: a plain `steps` list becomes one numbered, unlabelled group.
  if (!topic.groups) {
    const { steps, ...rest } = topic;
    return { ...rest, groups: [{ numbered: true, items: steps }] };
  }
  return topic;
}

function defaultStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * True when the topic was already shown, or when storage is unavailable.
 * Failing closed means a browser that can't remember never gets nagged on every load.
 */
export function hasSeenOnboarding(topicId, storage = defaultStorage()) {
  if (!storage) return true;
  try {
    return storage.getItem(SEEN_PREFIX + topicId) === '1';
  } catch {
    return true;
  }
}

export function markOnboardingSeen(topicId, storage = defaultStorage()) {
  if (!storage) return;
  try {
    storage.setItem(SEEN_PREFIX + topicId, '1');
  } catch {
    // Ignore storage errors in restricted privacy modes
  }
}

export function resetOnboarding(storage = defaultStorage()) {
  if (!storage) return;
  try {
    Object.values(ONBOARDING_TOPICS).forEach((id) => storage.removeItem(SEEN_PREFIX + id));
  } catch {
    // Ignore storage errors
  }
}
