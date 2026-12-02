import type { EventItem, Rsvp, XpEntry } from './types';

export const XP = {
  attend: 50,
  host: 100,
  create: 20,
  firstTimeActivity: 30,
  join: 5,
  post: 10,
  completeProfile: 20,
} as const;

/** Total XP needed to reach a level: 100 × (level − 1)². Level 1 starts at 0. */
export const xpForLevel = (level: number) => 100 * (level - 1) ** 2;

export function levelFromXp(xp: number): number {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return level;
}

export function levelProgress(xp: number) {
  const level = levelFromXp(xp);
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, current: xp - from, needed: to - from, ratio: (xp - from) / (to - from) };
}

export const LEVEL_NAMES = ['newbie', 'explorer', 'regular', 'localLegend', 'cityIcon'] as const;
export const levelName = (level: number) => LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, Math.floor((level - 1) / 2))];

export const totalXp = (entries: XpEntry[]) => entries.reduce((s, e) => s + e.amount, 0);

export interface Badge {
  id: string;
  emoji: string;
  /** i18n key for the badge name */
  name: string;
}

export interface BadgeContext {
  attended: EventItem[];
  hosted: EventItem[];
  following: number;
}

const BADGES: (Badge & { earned: (c: BadgeContext) => boolean })[] = [
  { id: 'first-event', emoji: '🎉', name: 'badge.firstEvent', earned: (c) => c.attended.length >= 1 },
  { id: 'first-padel', emoji: '🎾', name: 'badge.firstPadel', earned: (c) => c.attended.some((e) => e.interestId === 'padel') },
  { id: 'coffee-10', emoji: '☕', name: 'badge.coffee10', earned: (c) => c.attended.filter((e) => e.interestId === 'coffee').length >= 10 },
  { id: 'mountain', emoji: '🏔️', name: 'badge.mountain', earned: (c) => c.attended.some((e) => e.interestId === 'hiking') },
  { id: 'early-bird', emoji: '🐦', name: 'badge.earlyBird', earned: (c) => c.attended.filter((e) => new Date(e.startsAt).getHours() < 8).length >= 1 },
  { id: 'host', emoji: '🎤', name: 'badge.host', earned: (c) => c.hosted.length >= 1 },
  { id: 'connector', emoji: '🤝', name: 'badge.connector', earned: (c) => c.following >= 5 },
  { id: 'explorer', emoji: '🧭', name: 'badge.explorer', earned: (c) => new Set(c.attended.map((e) => e.interestId)).size >= 3 },
];

export const ALL_BADGES: Badge[] = BADGES.map(({ id, emoji, name }) => ({ id, emoji, name }));

export const earnedBadgeIds = (c: BadgeContext) => BADGES.filter((b) => b.earned(c)).map((b) => b.id);

/** Monday 00:00 of the week containing `d`. */
export function weekStart(d: Date): Date {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Number of consecutive weeks (ending this week or last week) with at least one attended event. */
export function weeklyStreak(attendedDates: Date[], now = new Date()): number {
  const weeks = new Set(attendedDates.map((d) => weekStart(d).getTime()));
  let cursor = weekStart(now);
  if (!weeks.has(cursor.getTime())) cursor = new Date(cursor.getTime() - 7 * 86400_000);
  let streak = 0;
  while (weeks.has(cursor.getTime())) {
    streak++;
    cursor = new Date(cursor.getTime() - 7 * 86400_000);
  }
  return streak;
}

/** Events checked into this week, per activity, e.g. { running: 3 }. */
export function thisWeekByActivity(attended: EventItem[], now = new Date()) {
  const start = weekStart(now).getTime();
  const out: Record<string, number> = {};
  for (const e of attended) {
    if (new Date(e.startsAt).getTime() >= start) out[e.interestId] = (out[e.interestId] ?? 0) + 1;
  }
  return out;
}

/** Splits RSVPs into going and waitlist, ordered by join time. */
export function rosterFor(eventId: string, rsvps: Rsvp[]) {
  const mine = rsvps.filter((r) => r.eventId === eventId).sort((a, b) => a.joinedAt - b.joinedAt);
  return { going: mine.filter((r) => r.status === 'going'), waitlist: mine.filter((r) => r.status === 'waitlist') };
}
