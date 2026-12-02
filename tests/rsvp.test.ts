import assert from 'node:assert/strict';
import { test } from 'node:test';

import { joinEvent, leaveEvent } from '../lib/rsvp.ts';

test('join goes to going while there is room, then waitlist', () => {
  let r = joinEvent([], 'e', 'a', 2, 1).rsvps;
  r = joinEvent(r, 'e', 'b', 2, 2).rsvps;
  const res = joinEvent(r, 'e', 'c', 2, 3);
  assert.equal(res.status, 'waitlist');
  assert.deepEqual(res.rsvps.map((x) => x.status), ['going', 'going', 'waitlist']);
});

test('joining twice is a no-op', () => {
  const r = joinEvent([], 'e', 'a', 2, 1).rsvps;
  assert.equal(joinEvent(r, 'e', 'a', 2, 2).rsvps.length, 1);
});

test('leaving promotes the first person on the waitlist', () => {
  let r = joinEvent([], 'e', 'a', 1, 1).rsvps;
  r = joinEvent(r, 'e', 'b', 1, 2).rsvps;
  r = joinEvent(r, 'e', 'c', 1, 3).rsvps;
  const res = leaveEvent(r, 'e', 'a');
  assert.equal(res.promotedUserId, 'b');
  assert.deepEqual(res.rsvps.map((x) => [x.userId, x.status]), [['b', 'going'], ['c', 'waitlist']]);
});

test('leaving the waitlist promotes nobody', () => {
  let r = joinEvent([], 'e', 'a', 1, 1).rsvps;
  r = joinEvent(r, 'e', 'b', 1, 2).rsvps;
  const res = leaveEvent(r, 'e', 'b');
  assert.equal(res.promotedUserId, undefined);
  assert.equal(res.rsvps.length, 1);
});
