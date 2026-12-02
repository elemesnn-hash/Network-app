import type { EventItem, Interest, Venue } from './types';

/**
 * Venue ranking (see the product spec, "Auto-events and venue ranking").
 * score = 0.40·Q + 0.20·P + 0.25·D + 0.10·H + 0.05·F, every term scaled to 0..1.
 */
export interface RankContext {
  /** Average rating of venues of this category in the city. */
  cityAvgRating: number;
  /** Highest review count among the candidates. */
  maxReviews: number;
  /** Distance at which D reaches 0 (10 km normally, 25 km for hiking). */
  maxDistanceKm: number;
}

const BAYES_M = 50;

export function bayesianRating(rating: number, reviews: number, cityAvg: number) {
  return (reviews * rating + BAYES_M * cityAvg) / (reviews + BAYES_M);
}

export function venueScore(v: Venue, ctx: RankContext): number {
  if (!v.openForSlot) return -1; // closed during the slot: never picked
  const q = (bayesianRating(v.rating, v.reviewCount, ctx.cityAvgRating) - 1) / 4;
  const p = ctx.maxReviews > 0 ? Math.log1p(v.reviewCount) / Math.log1p(ctx.maxReviews) : 0;
  const d = Math.max(0, 1 - v.distanceKm / ctx.maxDistanceKm);
  const h = 1;
  const f = (v.pastEventRatings ?? 0) >= 5 && v.pastEventRating != null ? (v.pastEventRating - 1) / 4 : 0.5;
  return 0.4 * q + 0.2 * p + 0.25 * d + 0.1 * h + 0.05 * f;
}

export function rankVenues(venues: Venue[], maxDistanceKm = 10): Venue[] {
  const open = venues.filter((v) => v.openForSlot);
  if (open.length === 0) return [];
  const ctx: RankContext = {
    cityAvgRating: open.reduce((s, v) => s + v.rating, 0) / open.length,
    maxReviews: Math.max(...open.map((v) => v.reviewCount)),
    maxDistanceKm,
  };
  return [...open].sort((a, b) => venueScore(b, ctx) - venueScore(a, ctx));
}

/** Demand signals for one interest in one city and time slot. */
export interface DemandSignal {
  interestId: string;
  /** People in the city who follow this interest. */
  followers: number;
  /** "I'd join if…" taps for this slot. */
  wouldJoin: number;
  /** People who joined the same slot in the past 4 weeks. */
  pastJoiners: number;
}

/** Expected sign-ups = Σ p(join). A simple weighted version for launch. */
export function expectedTurnout(s: DemandSignal): number {
  return s.followers * 0.08 + s.wouldJoin * 0.6 + s.pastJoiners * 0.35;
}

export type PlannerAction =
  | { type: 'create'; interestId: string; expected: number }
  | { type: 'duplicate'; eventId: string }
  | { type: 'cancel'; eventId: string; reason: 'too-few' };

/**
 * Decides what to do for one city. Pure function so it can run in an Edge Function on a nightly cron.
 *  - create: no upcoming auto-event for the interest and expected ≥ 1.5 × minimum
 *  - duplicate: event is full and its waitlist ≥ minimum
 *  - cancel: starts within 24 h and sign-ups < minimum
 */
export function planCity(params: {
  interests: Interest[];
  signals: DemandSignal[];
  upcoming: (EventItem & { going: number; waitlist: number })[];
  now: Date;
}): PlannerAction[] {
  const { interests, signals, upcoming, now } = params;
  const actions: PlannerAction[] = [];
  for (const interest of interests) {
    const sig = signals.find((s) => s.interestId === interest.id);
    if (!sig) continue;
    const hasAuto = upcoming.some((e) => e.interestId === interest.id && e.source === 'auto');
    const expected = expectedTurnout(sig);
    if (!hasAuto && expected >= 1.5 * interest.minAttendees) {
      actions.push({ type: 'create', interestId: interest.id, expected: Math.round(expected) });
    }
  }
  for (const e of upcoming) {
    const hoursToStart = (new Date(e.startsAt).getTime() - now.getTime()) / 3600_000;
    if (e.going >= e.capacity && e.waitlist >= e.minAttendees) actions.push({ type: 'duplicate', eventId: e.id });
    else if (e.source === 'auto' && hoursToStart <= 24 && hoursToStart > 0 && e.going < e.minAttendees) {
      actions.push({ type: 'cancel', eventId: e.id, reason: 'too-few' });
    }
  }
  return actions;
}

/** Default slot per activity: day offset from today and hour. */
const DEFAULT_SLOTS: Record<string, { hour: number; title: string }> = {
  running: { hour: 7, title: 'Morning run' },
  padel: { hour: 19, title: 'Evening padel doubles' },
  yoga: { hour: 9, title: 'Morning yoga' },
  gym: { hour: 18, title: 'Gym buddies session' },
  golf: { hour: 10, title: 'Golf: 9 holes' },
  hiking: { hour: 8, title: 'Mountain hike' },
  coffee: { hour: 10, title: 'Networking coffee chat' },
  startup: { hour: 19, title: 'Startup founders meetup' },
  cycling: { hour: 8, title: 'Weekend bike ride' },
  boardgames: { hour: 19, title: 'Board games night' },
  football: { hour: 11, title: 'Pickup football' },
  languages: { hour: 19, title: 'Language exchange' },
};

/** Next Saturday (or today+2 for weekday activities) at the slot hour. */
export function slotFor(interestId: string, now: Date): Date {
  const slot = DEFAULT_SLOTS[interestId] ?? { hour: 10, title: '' };
  const d = new Date(now);
  const weekend = slot.hour < 12;
  const add = weekend ? ((6 - d.getDay() + 7) % 7 || 7) : 2;
  d.setDate(d.getDate() + add);
  d.setHours(slot.hour, 0, 0, 0);
  return d;
}

export const autoTitle = (interestId: string) => DEFAULT_SLOTS[interestId]?.title ?? 'Meetup';

/* ---------- Demo data stand-ins (replaced by Google Places and real signals in production) ---------- */

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}

const VENUE_WORDS: Record<string, string[]> = {
  park: ['Central Park', 'Riverside Park', 'Botanical Garden', 'City Stadium track'],
  sports_club: ['Padel Arena', 'Smash Padel Club', 'Court 360', 'Padel Point'],
  yoga_studio: ['Lotus Studio', 'Breathe Yoga', 'Sun Salute Loft'],
  gym: ['Iron Temple', 'Pulse Fitness', 'Move Gym'],
  golf_course: ['Green Valley Golf', 'Hills Golf Club'],
  hiking_area: ['Big Lake trailhead', 'Eagle Peak trail', 'Pine Gorge trail'],
  cafe: ['Bloom Coffee Roasters', 'Book & Bean', 'Daily Grind', 'Meeple Café'],
  coworking_space: ['Hub Coworking', 'Spark Space', 'Launchpad'],
  sports_complex: ['Arena Sports Complex', 'Victory Fields'],
};

export function demoVenues(city: string, interest: Interest): Venue[] {
  const names = VENUE_WORDS[interest.placeType] ?? ['Community Center'];
  return names.map((name, i) => {
    const h = hash(city + name);
    return {
      id: `${interest.id}-${i}`,
      name,
      rating: 3.8 + (h % 12) / 10,
      reviewCount: 20 + (h % 1500),
      distanceKm: 0.5 + (h % 80) / 10,
      openForSlot: h % 9 !== 0,
    };
  });
}

export function demoSignal(city: string, interestId: string, iFollow: boolean): DemandSignal {
  const h = hash(city + interestId);
  return {
    interestId,
    followers: 20 + (h % 140) + (iFollow ? 1 : 0),
    wouldJoin: h % 6,
    pastJoiners: h % 9,
  };
}
