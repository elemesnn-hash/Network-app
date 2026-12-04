import assert from 'node:assert/strict';
import { test } from 'node:test';

import { levelFromXp, levelProgress, weeklyStreak, xpForLevel } from '../lib/game.ts';

test('levels follow 100 × (level − 1)²', () => {
  assert.equal(xpForLevel(1), 0);
  assert.equal(xpForLevel(2), 100);
  assert.equal(xpForLevel(3), 400);
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(99), 1);
  assert.equal(levelFromXp(100), 2);
  assert.equal(levelFromXp(450), 3);
  assert.deepEqual(levelProgress(250), { level: 2, current: 150, needed: 300, ratio: 0.5 });
});

test('weekly streak counts consecutive weeks with an event', () => {
  const now = new Date('2026-12-02T12:00:00'); // Wednesday
  const d = (s: string) => new Date(s);
  assert.equal(weeklyStreak([], now), 0);
  assert.equal(weeklyStreak([d('2026-12-01T08:00:00')], now), 1);
  assert.equal(weeklyStreak([d('2026-12-01T08:00:00'), d('2026-11-25T08:00:00'), d('2026-11-17T08:00:00')], now), 3);
  // nothing this week yet, but last week counts so the streak is not lost mid-week
  assert.equal(weeklyStreak([d('2026-11-25T08:00:00'), d('2026-11-18T08:00:00')], now), 2);
  // a gap breaks the streak
  assert.equal(weeklyStreak([d('2026-12-01T08:00:00'), d('2026-11-10T08:00:00')], now), 1);
});
