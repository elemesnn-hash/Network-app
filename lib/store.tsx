import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { autoTitle, demoSignal, demoVenues, planCity, rankVenues, slotFor } from './autoEvents';
import { INTERESTS, interestById, seedEvents, seedPosts, seedRsvps, seedUsers } from './data';
import { earnedBadgeIds, levelProgress, totalXp, weeklyStreak, XP, ALL_BADGES, thisWeekByActivity } from './game';
import { detectLanguage, translate, type TKey } from './i18n';
import { joinEvent, leaveEvent } from './rsvp';
import type { AppLanguage, EventItem, Me, Post, Rsvp, User, Visibility, XpEntry } from './types';

const STORAGE_KEY = 'connect.state.v1';
export const ME_ID = 'me';
export const CREW_ID = 'crew';

interface State {
  me: Me | null;
  users: User[];
  events: EventItem[];
  rsvps: Rsvp[];
  following: string[];
  followers: string[];
  posts: Post[];
  xp: XpEntry[];
  seenBadges: string[];
}

const EMPTY: State = { me: null, users: [], events: [], rsvps: [], following: [], followers: [], posts: [], xp: [], seenBadges: [] };

export interface Toast {
  id: number;
  emoji: string;
  text: string;
}

export interface NewEventInput {
  title: string;
  interestId: string;
  venue: string;
  startsAt: string;
  capacity: number;
  language: string;
  visibility: Visibility;
  groupIds?: string[];
  description?: string;
}

const crewUser = (city: string): User => ({
  id: CREW_ID,
  name: 'Connect Crew',
  username: 'connect.crew',
  emoji: '✨',
  color: '#FDE68A',
  bio: 'We create events at the best places in town when enough people want to go.',
  city,
  languages: ['en', 'ru', 'kk'],
  interests: INTERESTS.map((i) => i.id),
  verified: true,
  isOrg: true,
});

/** Runs the auto-event planner for the user's city and interests and adds the events it decides to create. */
function runPlanner(s: State, now = new Date()): State {
  if (!s.me) return s;
  const city = s.me.city;
  const mine = INTERESTS.filter((i) => s.me!.interests.includes(i.id));
  const upcoming = s.events
    .filter((e) => new Date(e.startsAt) > now)
    .map((e) => {
      const r = s.rsvps.filter((x) => x.eventId === e.id);
      return { ...e, going: r.filter((x) => x.status === 'going').length, waitlist: r.filter((x) => x.status === 'waitlist').length };
    });
  const actions = planCity({
    interests: mine,
    signals: mine.map((i) => demoSignal(city, i.id, true)),
    upcoming,
    now,
  });
  const events = [...s.events];
  const rsvps = [...s.rsvps];
  for (const a of actions) {
    if (a.type !== 'create') continue;
    const interest = interestById(a.interestId);
    const venue = rankVenues(demoVenues(city, interest), interest.id === 'hiking' ? 25 : 10)[0];
    if (!venue) continue;
    const id = `auto-${interest.id}-${slotFor(interest.id, now).toISOString().slice(0, 10)}`;
    if (events.some((e) => e.id === id)) continue;
    events.push({
      id,
      title: autoTitle(interest.id),
      interestId: interest.id,
      hostId: CREW_ID,
      venue: `${venue.name} · ⭐ ${venue.rating.toFixed(1)} (${venue.reviewCount})`,
      city,
      startsAt: slotFor(interest.id, now).toISOString(),
      durationMin: 90,
      capacity: interest.maxAttendees,
      minAttendees: interest.minAttendees,
      language: s.me.languages[0] ?? 'en',
      visibility: 'public',
      source: 'auto',
    });
    // A few people nearby who follow this interest have already joined.
    s.users
      .filter((u) => u.interests.includes(interest.id) && !u.isOrg)
      .slice(0, Math.max(0, interest.maxAttendees - 1))
      .forEach((u, i) => rsvps.push({ eventId: id, userId: u.id, status: 'going', joinedAt: i }));
  }
  return { ...s, events, rsvps };
}

interface Store extends State {
  ready: boolean;
  lang: AppLanguage;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
  toasts: Toast[];
  setLanguage: (lang: AppLanguage) => void;
  completeOnboarding: (p: { name: string; emoji: string; color: string; interests: string[]; city: string; languages: string[]; appLanguage: AppLanguage }) => void;
  join: (eventId: string) => void;
  leave: (eventId: string) => void;
  checkIn: (eventId: string) => void;
  createEvent: (input: NewEventInput) => string;
  toggleFollow: (userId: string) => void;
  reset: () => void;
  // derived
  userById: (id: string) => User | undefined;
  visibleEvents: EventItem[];
  myRsvp: (eventId: string) => Rsvp | undefined;
  xpTotal: number;
  progress: ReturnType<typeof levelProgress>;
  streak: number;
  weekCounts: Record<string, number>;
  badges: string[];
  attended: EventItem[];
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(EMPTY);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [deviceLang] = useState<AppLanguage>(detectLanguage);
  const [pendingLang, setPendingLang] = useState<AppLanguage | null>(null);
  const toastId = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setState(runPlanner({ ...EMPTY, ...JSON.parse(raw) }));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const lang: AppLanguage = state.me?.appLanguage ?? pendingLang ?? deviceLang;
  const t = useCallback((key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);

  const toast = useCallback((emoji: string, text: string) => {
    const id = ++toastId.current;
    setToasts((ts) => [...ts, { id, emoji, text }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 2600);
  }, []);

  const addXp = (s: State, amount: number, reason: string): State => ({
    ...s,
    xp: [...s.xp, { amount, reason, at: new Date().toISOString() }],
  });

  // Derived values
  const userById = useCallback(
    (id: string) => (id === ME_ID ? state.me ?? undefined : state.users.find((u) => u.id === id)),
    [state.me, state.users],
  );

  const visibleEvents = useMemo(
    () =>
      state.events.filter((e) => {
        if (e.hostId === ME_ID || e.visibility === 'public') return true;
        if (e.visibility === 'connections') return state.following.includes(e.hostId);
        return e.groupIds?.includes(ME_ID) ?? false;
      }),
    [state.events, state.following],
  );

  const attended = useMemo(
    () =>
      state.rsvps
        .filter((r) => r.userId === ME_ID && r.checkedIn)
        .map((r) => state.events.find((e) => e.id === r.eventId))
        .filter((e): e is EventItem => !!e),
    [state.rsvps, state.events],
  );

  const hosted = useMemo(() => state.events.filter((e) => e.hostId === ME_ID), [state.events]);
  const badges = useMemo(
    () => earnedBadgeIds({ attended, hosted, following: state.following.length }),
    [attended, hosted, state.following.length],
  );
  const xpTotal = totalXp(state.xp);
  const progress = levelProgress(xpTotal);
  const streak = weeklyStreak(attended.map((e) => new Date(e.startsAt)));
  const weekCounts = thisWeekByActivity(attended);

  // Celebrate newly unlocked badges.
  useEffect(() => {
    if (!ready || !state.me) return;
    const fresh = badges.filter((b) => !state.seenBadges.includes(b));
    if (fresh.length === 0) return;
    fresh.forEach((id) => {
      const b = ALL_BADGES.find((x) => x.id === id)!;
      toast(b.emoji, t('badge.unlocked', { name: t(b.name as TKey) }));
    });
    setState((s) => ({ ...s, seenBadges: [...s.seenBadges, ...fresh] }));
  }, [badges, ready, state.me, state.seenBadges, t, toast]);

  const store: Store = {
    ...state,
    ready,
    lang,
    t,
    toasts,
    userById,
    visibleEvents,
    attended,
    badges,
    xpTotal,
    progress,
    streak,
    weekCounts,
    myRsvp: (eventId) => state.rsvps.find((r) => r.eventId === eventId && r.userId === ME_ID),

    setLanguage: (l) => {
      if (state.me) setState((s) => ({ ...s, me: s.me ? { ...s.me, appLanguage: l } : s.me }));
      else setPendingLang(l);
    },

    completeOnboarding: (p) => {
      const me: Me = {
        id: ME_ID,
        name: p.name.trim(),
        username: p.name.trim().toLowerCase().replace(/\s+/g, '.'),
        emoji: p.emoji,
        color: p.color,
        bio: '',
        city: p.city.trim(),
        languages: p.languages,
        interests: p.interests,
        appLanguage: p.appLanguage,
        onboarded: true,
      };
      let s: State = {
        ...EMPTY,
        me,
        users: [...seedUsers(me.city), crewUser(me.city)],
        events: seedEvents(me.city),
        rsvps: seedRsvps(),
        posts: seedPosts(),
        followers: ['u1', 'u5'],
      };
      s = addXp(s, XP.completeProfile, 'profile');
      s = runPlanner(s);
      setState(s);
      toast('🎉', t('xp.toast', { xp: XP.completeProfile }));
    },

    join: (eventId) => {
      const e = state.events.find((x) => x.id === eventId);
      if (!e) return;
      const res = joinEvent(state.rsvps, eventId, ME_ID, e.capacity);
      let s = { ...state, rsvps: res.rsvps };
      if (res.status === 'going') {
        s = addXp(s, XP.join, 'join');
        toast(interestById(e.interestId).emoji, t('xp.toast', { xp: XP.join }));
      }
      setState(s);
    },

    leave: (eventId) => {
      const res = leaveEvent(state.rsvps, eventId, ME_ID);
      setState({ ...state, rsvps: res.rsvps });
      if (res.promotedUserId) {
        const u = state.users.find((x) => x.id === res.promotedUserId);
        if (u) toast('🎟️', t('event.promoted', { name: u.name }));
      }
    },

    checkIn: (eventId) => {
      const e = state.events.find((x) => x.id === eventId);
      if (!e) return;
      const firstTime = !attended.some((a) => a.interestId === e.interestId);
      let s: State = {
        ...state,
        rsvps: state.rsvps.map((r) => (r.eventId === eventId && r.userId === ME_ID ? { ...r, checkedIn: true } : r)),
      };
      const gained = XP.attend + (firstTime ? XP.firstTimeActivity : 0);
      s = addXp(s, gained, 'attend');
      setState(s);
      toast('🔥', t('xp.toast', { xp: gained }));
    },

    createEvent: (input) => {
      const id = `ev-${Date.now()}`;
      const event: EventItem = {
        ...input,
        id,
        hostId: ME_ID,
        city: state.me?.city ?? '',
        durationMin: 90,
        minAttendees: Math.min(input.capacity, interestById(input.interestId).minAttendees),
        source: 'user',
      };
      let s: State = {
        ...state,
        events: [...state.events, event],
        rsvps: [...state.rsvps, { eventId: id, userId: ME_ID, status: 'going', joinedAt: Date.now() }],
      };
      s = addXp(s, XP.create, 'create');
      setState(s);
      toast('🚀', t('xp.toast', { xp: XP.create }));
      return id;
    },

    toggleFollow: (userId) => {
      setState((s) => ({
        ...s,
        following: s.following.includes(userId) ? s.following.filter((x) => x !== userId) : [...s.following, userId],
      }));
    },

    reset: () => {
      setState(EMPTY);
      AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    },
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
