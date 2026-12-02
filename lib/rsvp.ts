import type { Rsvp } from './types';

export interface RsvpResult {
  rsvps: Rsvp[];
  /** The status the user ended up with, or null if they left. */
  status: 'going' | 'waitlist' | null;
  /** User promoted from the waitlist because a spot opened. */
  promotedUserId?: string;
}

/** One-tap join: you're going if there's room, otherwise you join the waitlist. */
export function joinEvent(rsvps: Rsvp[], eventId: string, userId: string, capacity: number, now = Date.now()): RsvpResult {
  const existing = rsvps.find((r) => r.eventId === eventId && r.userId === userId);
  if (existing) return { rsvps, status: existing.status };
  const going = rsvps.filter((r) => r.eventId === eventId && r.status === 'going').length;
  const status = going < capacity ? 'going' : 'waitlist';
  return { rsvps: [...rsvps, { eventId, userId, status, joinedAt: now }], status };
}

/** One-tap cancel: frees your spot and promotes the first person on the waitlist. */
export function leaveEvent(rsvps: Rsvp[], eventId: string, userId: string): RsvpResult {
  const existing = rsvps.find((r) => r.eventId === eventId && r.userId === userId);
  if (!existing) return { rsvps, status: null };
  let next = rsvps.filter((r) => r !== existing);
  let promotedUserId: string | undefined;
  if (existing.status === 'going') {
    const first = next
      .filter((r) => r.eventId === eventId && r.status === 'waitlist')
      .sort((a, b) => a.joinedAt - b.joinedAt)[0];
    if (first) {
      promotedUserId = first.userId;
      next = next.map((r) => (r === first ? { ...r, status: 'going' } : r));
    }
  }
  return { rsvps: next, status: null, promotedUserId };
}
