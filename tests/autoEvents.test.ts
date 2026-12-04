import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bayesianRating, expectedTurnout, planCity, rankVenues } from '../lib/autoEvents.ts';
import type { EventItem, Interest, Venue } from '../lib/types.ts';

const v = (p: Partial<Venue> & { id: string }): Venue => ({ name: p.id, rating: 4.5, reviewCount: 100, distanceKm: 2, openForSlot: true, ...p });

test('a few perfect reviews do not beat many great ones', () => {
  assert.ok(bayesianRating(5, 3, 4.3) < bayesianRating(4.7, 900, 4.3));
  const ranked = rankVenues([v({ id: 'tiny', rating: 5, reviewCount: 3 }), v({ id: 'popular', rating: 4.7, reviewCount: 900 })]);
  assert.equal(ranked[0].id, 'popular');
});

test('closed venues are never picked and closer wins on a tie', () => {
  const ranked = rankVenues([v({ id: 'closed', openForSlot: false, rating: 5, reviewCount: 5000 }), v({ id: 'far', distanceKm: 9 }), v({ id: 'near', distanceKm: 1 })]);
  assert.deepEqual(ranked.map((x) => x.id), ['near', 'far']);
});

const padel: Interest = { id: 'padel', emoji: '🎾', color: '#000', minAttendees: 4, maxAttendees: 4, placeType: 'sports_club' };
const now = new Date('2026-12-02T12:00:00Z');
const ev = (p: Partial<EventItem> & { id: string; going: number; waitlist: number }) => ({
  title: '', interestId: 'padel', hostId: 'h', venue: '', city: 'X', startsAt: '2026-12-05T10:00:00Z', durationMin: 90,
  capacity: 4, minAttendees: 4, language: 'en', visibility: 'public' as const, source: 'auto' as const, ...p,
});

test('creates an event only when expected turnout is at least 1.5 × minimum', () => {
  const strong = { interestId: 'padel', followers: 50, wouldJoin: 3, pastJoiners: 2 };
  const weak = { interestId: 'padel', followers: 10, wouldJoin: 0, pastJoiners: 0 };
  assert.ok(expectedTurnout(strong) >= 6);
  assert.equal(planCity({ interests: [padel], signals: [strong], upcoming: [], now })[0]?.type, 'create');
  assert.equal(planCity({ interests: [padel], signals: [weak], upcoming: [], now }).length, 0);
});

test('duplicates full events with a long waitlist and cancels thin ones before start', () => {
  const actions = planCity({
    interests: [padel],
    signals: [],
    upcoming: [
      ev({ id: 'full', going: 4, waitlist: 5 }),
      ev({ id: 'thin', going: 1, waitlist: 0, startsAt: '2026-12-03T08:00:00Z' }),
    ],
    now,
  });
  assert.deepEqual(actions, [
    { type: 'duplicate', eventId: 'full' },
    { type: 'cancel', eventId: 'thin', reason: 'too-few' },
  ]);
});
