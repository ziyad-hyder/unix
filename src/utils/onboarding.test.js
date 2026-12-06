import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  ONBOARDING_TOPICS,
  getOnboardingTopic,
  hasSeenOnboarding,
  markOnboardingSeen,
  resetOnboarding,
} from './onboarding.js';

function fakeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

describe('onboarding.js', () => {
  test('every topic has a title and at least one step with heading and text', () => {
    for (const id of Object.values(ONBOARDING_TOPICS)) {
      const topic = getOnboardingTopic(id);
      assert.ok(topic, id);
      assert.ok(topic.title);
      assert.ok(topic.groups.length > 0);
      topic.groups.forEach((g) => {
        assert.ok(g.items.length > 0, `${id}: empty group`);
        g.items.forEach((s) => {
          assert.ok(s.heading && s.text, `${id}: item missing heading/text`);
        });
      });
    }
  });

  test('transactions topic separates the tab overview from the numbered rental flow', () => {
    const topic = getOnboardingTopic(ONBOARDING_TOPICS.TRANSACTIONS);
    assert.strictEqual(topic.groups[0].numbered, false);
    assert.strictEqual(topic.groups[1].numbered, true);
    assert.strictEqual(topic.groups[1].items.length, 3);
    assert.strictEqual(topic.tips.length, 3);
  });

  test('plain steps topics normalise to one numbered group', () => {
    const topic = getOnboardingTopic(ONBOARDING_TOPICS.WELCOME);
    assert.strictEqual(topic.groups.length, 1);
    assert.strictEqual(topic.groups[0].numbered, true);
  });

  test('unknown topic returns null', () => {
    assert.strictEqual(getOnboardingTopic('nope'), null);
  });

  test('policy numbers in copy come from policy.js', () => {
    const text = JSON.stringify(getOnboardingTopic(ONBOARDING_TOPICS.TRANSACTIONS));
    assert.ok(!text.includes('12 hours'));
    assert.ok(text.includes('48 hours'));
    assert.ok(text.includes('3 days'));
    assert.ok(text.includes('5 times'));
    assert.ok(text.includes('10 minutes'));
  });

  test('seen state is per topic and persists', () => {
    const s = fakeStorage();
    assert.strictEqual(hasSeenOnboarding('welcome', s), false);
    markOnboardingSeen('welcome', s);
    assert.strictEqual(hasSeenOnboarding('welcome', s), true);
    assert.strictEqual(hasSeenOnboarding('listing', s), false);
  });

  test('resetOnboarding clears all topics', () => {
    const s = fakeStorage();
    Object.values(ONBOARDING_TOPICS).forEach((id) => markOnboardingSeen(id, s));
    resetOnboarding(s);
    Object.values(ONBOARDING_TOPICS).forEach((id) => assert.strictEqual(hasSeenOnboarding(id, s), false));
  });

  test('unavailable or throwing storage counts as seen (never nag)', () => {
    assert.strictEqual(hasSeenOnboarding('welcome', null), true);
    const broken = { getItem: () => { throw new Error('denied'); } };
    assert.strictEqual(hasSeenOnboarding('welcome', broken), true);
    assert.doesNotThrow(() => markOnboardingSeen('welcome', { setItem: () => { throw new Error('denied'); } }));
  });
});
