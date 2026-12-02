import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { autoTitle, demoSignal, demoVenues, planCity, rankVenues, slotFor } from './autoEvents';
import { INTERESTS, interestById, seedEvents, seedPosts, seedRsvps, seedUsers } from './data';
import { earnedBadgeIds, levelProgress, totalXp, weeklyStreak, XP, ALL_BADGES, thisWeekByActivity } from './game';
import { detectLanguage, translate, type TKey } from './i18n';
import { createProfile, loadRemote, rpcCheckIn, rpcCreateEvent, rpcJoin, rpcLeave, setFollow, updateAppLanguage } from './remote';
import { joinEvent, leaveEvent } from './rsvp';
import { isLive, supabase } from './supabase';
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
  /** Live mode only: every follow edge we know of, and XP per person. */
  follows?: { from: string; to: string }[];
  xpByUser?: Record<string, { total: number; week: number }>;
}

const EMPTY: State = { me: null, users: [], events: [], rsvps: [], following: [], followers: [], posts: [], xp: [], seenBadges: [] };

/** Stable pseudo-random number for demo stats of sample people. */
const seed = (s: string, mod: number) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % mod;

export interface UserStats {
  xp: number;
  weekXp: number;
  events: number;
  followers: number;
  following: number;
  badges: string[];
}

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

export type ProfileInput = { name: string; emoji: string; color: string; interests: string[]; city: string; languages: string[]; appLanguage: AppLanguage };

interface Store extends State {
  ready: boolean;
  live: boolean;
  /** Live mode: signed in to an account (which may not have a profile yet). */
  signedIn: boolean;
  lang: AppLanguage;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
  toasts: Toast[];
  setLanguage: (lang: AppLanguage) => void;
  signUp: (email: string, password: string) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => void;
  completeOnboarding: (p: ProfileInput) => Promise<void>;
  join: (eventId: string) => void;
  leave: (eventId: string) => void;
  checkIn: (eventId: string) => void;
  createEvent: (input: NewEventInput) => Promise<string | null>;
  toggleFollow: (userId: string) => void;
  reset: () => void;
  refresh: () => Promise<void>;
  // derived
  userById: (id: string) => User | undefined;
  statsFor: (id: string) => UserStats;
  visibleEvents: EventItem[];
  myRsvp: (eventId: string) => Rsvp | undefined;
  canCheckIn: (event: EventItem) => boolean;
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
  const [uid, setUid] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [deviceLang] = useState<AppLanguage>(detectLanguage);
  const [pendingLang, setPendingLang] = useState<AppLanguage | null>(null);
  const toastId = useRef(0);
  const uidRef = useRef<string | null>(null);

  const toast = useCallback((emoji: string, text: string) => {
    const id = ++toastId.current;
    setToasts((ts) => [...ts, { id, emoji, text }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 2800);
  }, []);

  /** Live mode: reload everything from the database. */
  const refresh = useCallback(async () => {
    const id = uidRef.current;
    if (!isLive || !id) return;
    try {
      const data = await loadRemote(id);
      setState((s) => ({ ...s, ...data, seenBadges: s.me ? s.seenBadges : (null as unknown as string[]) }));
    } catch (e) {
      toast('⚠️', e instanceof Error ? e.message : String(e));
    }
  }, [toast]);

  useEffect(() => {
    if (!isLive) {
      AsyncStorage.getItem(STORAGE_KEY)
        .then((raw) => {
          if (raw) setState(runPlanner({ ...EMPTY, ...JSON.parse(raw) }));
        })
        .catch(() => {})
        .finally(() => setReady(true));
      return;
    }
    const sb = supabase!;
    const onSession = async (id: string | null) => {
      uidRef.current = id;
      setUid(id);
      if (!id) {
        setState(EMPTY);
        return;
      }
      try {
        const data = await loadRemote(id);
        // Badges already earned before this visit are not celebrated again.
        setState({ ...EMPTY, ...data, seenBadges: null as unknown as string[] });
      } catch (e) {
        toast('⚠️', e instanceof Error ? e.message : String(e));
      }
    };
    sb.auth
      .getSession()
      .then(({ data }) => onSession(data.session?.user.id ?? null))
      .finally(() => setReady(true));
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') onSession(session?.user.id ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [toast]);

  useEffect(() => {
    if (ready && !isLive) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const lang: AppLanguage = state.me?.appLanguage ?? pendingLang ?? deviceLang;
  const t = useCallback((key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);

  const fail = useCallback((e: unknown) => {
    const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
    toast('⚠️', msg);
    refresh();
  }, [refresh, toast]);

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

  const attendedBy = useCallback(
    (userId: string) =>
      state.rsvps
        .filter((r) => r.userId === userId && r.checkedIn)
        .map((r) => state.events.find((e) => e.id === r.eventId))
        .filter((e): e is EventItem => !!e),
    [state.rsvps, state.events],
  );
  const attended = useMemo(() => attendedBy(ME_ID), [attendedBy]);

  const hosted = useMemo(() => state.events.filter((e) => e.hostId === ME_ID), [state.events]);
  const badges = useMemo(
    () => earnedBadgeIds({ attended, hosted, following: state.following.length }),
    [attended, hosted, state.following.length],
  );
  const xpTotal = totalXp(state.xp);
  const progress = levelProgress(xpTotal);
  const streak = weeklyStreak(attended.map((e) => new Date(e.startsAt)));
  const weekCounts = thisWeekByActivity(attended);

  const statsFor = useCallback(
    (id: string): UserStats => {
      if (id === ME_ID) {
        return {
          xp: xpTotal,
          weekXp: isLive ? state.xpByUser?.[ME_ID]?.week ?? 0 : Math.min(xpTotal, 400),
          events: attended.length,
          followers: state.followers.length,
          following: state.following.length,
          badges,
        };
      }
      if (!isLive) {
        return {
          xp: 150 + seed(id, 1400),
          weekXp: 20 + seed(id + 'week', 260),
          events: state.rsvps.filter((r) => r.userId === id).length + seed(id, 30),
          followers: 20 + seed(id + 'f', 400) + (state.following.includes(id) ? 1 : 0),
          following: 15 + seed(id + 'g', 200),
          badges: ALL_BADGES.filter((_, i) => seed(id + i, 3) === 0).map((b) => b.id),
        };
      }
      const theirs = attendedBy(id);
      const follows = state.follows ?? [];
      return {
        xp: state.xpByUser?.[id]?.total ?? 0,
        weekXp: state.xpByUser?.[id]?.week ?? 0,
        events: theirs.length,
        followers: follows.filter((f) => f.to === id).length,
        following: follows.filter((f) => f.from === id).length,
        badges: earnedBadgeIds({
          attended: theirs,
          hosted: state.events.filter((e) => e.hostId === id),
          following: follows.filter((f) => f.from === id).length,
        }),
      };
    },
    [xpTotal, attended, state.followers.length, state.following, state.rsvps, state.xpByUser, state.follows, state.events, badges, attendedBy],
  );

  // Celebrate newly unlocked badges (not the ones someone already had when the app opened).
  useEffect(() => {
    if (!ready || !state.me) return;
    if (state.seenBadges === null) {
      setState((s) => ({ ...s, seenBadges: badges }));
      return;
    }
    const fresh = badges.filter((b) => !state.seenBadges.includes(b));
    if (fresh.length === 0) return;
    fresh.forEach((id) => {
      const b = ALL_BADGES.find((x) => x.id === id)!;
      toast(b.emoji, t('badge.unlocked', { name: t(b.name as TKey) }));
    });
    setState((s) => ({ ...s, seenBadges: [...(s.seenBadges ?? []), ...fresh] }));
  }, [badges, ready, state.me, state.seenBadges, t, toast]);

  const canCheckIn = (e: EventItem) => {
    if (!isLive) return true;
    const start = new Date(e.startsAt).getTime();
    const now = Date.now();
    return now >= start - 3600_000 && now <= start + e.durationMin * 60_000 + 3 * 3600_000;
  };

  const authError = (e: { message: string } | null) => (e ? e.message : null);

  const store: Store = {
    ...state,
    ready,
    live: isLive,
    signedIn: !!uid,
    lang,
    t,
    toasts,
    userById,
    statsFor,
    visibleEvents,
    attended,
    badges,
    xpTotal,
    progress,
    streak,
    weekCounts,
    canCheckIn,
    refresh,
    myRsvp: (eventId) => state.rsvps.find((r) => r.eventId === eventId && r.userId === ME_ID),

    setLanguage: (l) => {
      if (state.me) {
        setState((s) => ({ ...s, me: s.me ? { ...s.me, appLanguage: l } : s.me }));
        if (isLive && uid) updateAppLanguage(uid, l).catch(fail);
      } else setPendingLang(l);
    },

    signUp: async (email, password) => {
      const { data, error } = await supabase!.auth.signUp({ email: email.trim(), password });
      if (error) return error.message;
      if (!data.session) return t('auth.checkEmail');
      return null;
    },

    signIn: async (email, password) => {
      const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
      return authError(error);
    },

    signOut: () => {
      supabase?.auth.signOut();
    },

    completeOnboarding: async (p) => {
      if (isLive) {
        if (!uid) return;
        try {
          await createProfile(uid, p);
          await refresh();
          toast('🎉', t('xp.toast', { xp: XP.completeProfile }));
        } catch (e) {
          fail(e);
        }
        return;
      }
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
      if (isLive) rpcJoin(eventId).then(refresh, fail);
    },

    leave: (eventId) => {
      const res = leaveEvent(state.rsvps, eventId, ME_ID);
      setState({ ...state, rsvps: res.rsvps });
      if (isLive) {
        rpcLeave(eventId).then((promoted) => {
          const u = promoted && state.users.find((x) => x.id === promoted);
          if (u) toast('🎟️', t('event.promoted', { name: u.name }));
          refresh();
        }, fail);
        return;
      }
      if (res.promotedUserId) {
        const u = state.users.find((x) => x.id === res.promotedUserId);
        if (u) toast('🎟️', t('event.promoted', { name: u.name }));
      }
    },

    checkIn: (eventId) => {
      const e = state.events.find((x) => x.id === eventId);
      if (!e) return;
      const firstTime = !attended.some((a) => a.interestId === e.interestId);
      const gained = XP.attend + (firstTime ? XP.firstTimeActivity : 0);
      let s: State = {
        ...state,
        rsvps: state.rsvps.map((r) => (r.eventId === eventId && r.userId === ME_ID ? { ...r, checkedIn: true } : r)),
      };
      s = addXp(s, gained, 'attend');
      setState(s);
      toast('🔥', t('xp.toast', { xp: gained }));
      if (isLive) rpcCheckIn(eventId).then(refresh, fail);
    },

    createEvent: async (input) => {
      if (isLive) {
        if (!uid) return null;
        try {
          const id = await rpcCreateEvent(uid, input);
          await refresh();
          toast('🚀', t('xp.toast', { xp: XP.create }));
          return id;
        } catch (e) {
          fail(e);
          return null;
        }
      }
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
      const follow = !state.following.includes(userId);
      setState((s) => ({
        ...s,
        following: follow ? [...s.following, userId] : s.following.filter((x) => x !== userId),
        follows: s.follows && (follow ? [...s.follows, { from: ME_ID, to: userId }] : s.follows.filter((f) => !(f.from === ME_ID && f.to === userId))),
      }));
      if (isLive && uid) setFollow(uid, userId, follow).catch(fail);
    },

    reset: () => {
      if (isLive) {
        supabase?.auth.signOut();
        return;
      }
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
