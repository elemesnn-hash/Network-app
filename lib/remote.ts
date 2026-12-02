/**
 * Reads and writes Connect's data in Supabase. The rest of the app uses the same local
 * shapes as demo mode, with the signed-in user's id shown as 'me'.
 */
import { weekStart } from './game';
import { supabase } from './supabase';
import type { AppLanguage, EventItem, Me, Post, Rsvp, User, Visibility, XpEntry } from './types';

export const ME = 'me';

export interface RemoteData {
  me: Me | null;
  users: User[];
  events: EventItem[];
  rsvps: Rsvp[];
  following: string[];
  followers: string[];
  follows: { from: string; to: string }[];
  posts: Post[];
  xp: XpEntry[];
  xpByUser: Record<string, { total: number; week: number }>;
}

function db() {
  if (!supabase) throw new Error('No backend configured');
  return supabase;
}

/** Turns names like "almaty " into "Almaty" so people in the same city match. */
export function normaliseCity(city: string) {
  return city
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => w.charAt(0).toLocaleUpperCase() + w.slice(1))
    .join(' ');
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);

export async function loadRemote(uid: string): Promise<RemoteData> {
  const s = db();
  const local = (id: string) => (id === uid ? ME : id);

  const { data: meRow, error: meErr } = await s.from('profiles').select('*').eq('id', uid).maybeSingle();
  if (meErr) throw meErr;
  if (!meRow) {
    return { me: null, users: [], events: [], rsvps: [], following: [], followers: [], follows: [], posts: [], xp: [], xpByUser: {} };
  }
  const cityLike = escapeLike(meRow.city);

  const toUser = (r: any): User => ({
    id: local(r.id),
    name: r.name,
    username: r.username,
    emoji: r.emoji,
    color: r.color,
    bio: r.bio,
    city: r.city,
    languages: r.languages ?? [],
    interests: r.interests ?? [],
    verified: r.verified,
    isOrg: r.is_org,
  });
  const me: Me = { ...toUser(meRow), id: ME, appLanguage: (meRow.app_language as AppLanguage) ?? 'en', onboarded: true };

  const since = new Date(Date.now() - 14 * 86400_000).toISOString();
  const [cityPeople, follows, cityEvents, myRsvps] = await Promise.all([
    s.from('profiles').select('*').ilike('city', cityLike).limit(500),
    s.from('follows').select('follower_id, followee_id').limit(5000),
    s.from('events').select('*').eq('status', 'scheduled').ilike('city', cityLike).gte('starts_at', since).order('starts_at').limit(300),
    s.from('rsvps').select('event_id').eq('user_id', uid),
  ]);
  for (const r of [cityPeople, follows, cityEvents, myRsvps]) if (r.error) throw r.error;

  // Events I joined in other cities or further back
  const haveIds = new Set((cityEvents.data ?? []).map((e: any) => e.id));
  const missing = (myRsvps.data ?? []).map((r: any) => r.event_id).filter((id: string) => !haveIds.has(id));
  const extraEvents = missing.length ? await s.from('events').select('*').in('id', missing) : { data: [], error: null };
  if (extraEvents.error) throw extraEvents.error;
  const eventRows = [...(cityEvents.data ?? []), ...(extraEvents.data ?? [])];
  const eventIds = eventRows.map((e: any) => e.id);

  const followRows = (follows.data ?? []).map((f: any) => ({ from: local(f.follower_id), to: local(f.followee_id) }));
  const following = followRows.filter((f) => f.from === ME).map((f) => f.to);
  const followers = followRows.filter((f) => f.to === ME).map((f) => f.from);

  // People I follow who live elsewhere still show up in my lists
  const userRows = [...(cityPeople.data ?? [])];
  const known = new Set(userRows.map((u: any) => u.id));
  const hostIds = eventRows.map((e: any) => e.host_id).filter(Boolean);
  const wanted = [...new Set([...following.filter((id) => id !== ME), ...followers, ...hostIds])].filter((id) => !known.has(id) && id !== uid);
  if (wanted.length) {
    const more = await s.from('profiles').select('*').in('id', wanted);
    if (more.error) throw more.error;
    userRows.push(...(more.data ?? []));
  }
  const userIds = userRows.map((u: any) => u.id);

  const [rsvps, xp, posts] = await Promise.all([
    eventIds.length ? s.from('rsvps').select('*').in('event_id', eventIds) : Promise.resolve({ data: [], error: null }),
    s.from('xp_events').select('user_id, amount, reason, created_at').in('user_id', userIds).limit(10000),
    s.from('posts').select('*').in('author_id', userIds).order('created_at', { ascending: false }).limit(40),
  ]);
  for (const r of [rsvps, xp, posts]) if (r.error) throw r.error;

  const monday = weekStart(new Date()).getTime();
  const xpByUser: RemoteData['xpByUser'] = {};
  const myXp: XpEntry[] = [];
  for (const x of xp.data ?? []) {
    const id = local(x.user_id);
    const row = (xpByUser[id] ??= { total: 0, week: 0 });
    row.total += x.amount;
    if (new Date(x.created_at).getTime() >= monday) row.week += x.amount;
    if (id === ME) myXp.push({ amount: x.amount, reason: x.reason, at: x.created_at });
  }

  return {
    me,
    users: userRows.filter((u: any) => u.id !== uid).map(toUser),
    events: eventRows.map(
      (e: any): EventItem => ({
        id: e.id,
        title: e.title,
        interestId: e.interest_id,
        hostId: e.host_id ? local(e.host_id) : 'crew',
        venue: e.venue,
        city: e.city,
        startsAt: e.starts_at,
        durationMin: e.duration_min,
        capacity: e.capacity,
        minAttendees: e.min_attendees,
        language: e.language,
        visibility: e.visibility as Visibility,
        groupIds: (e.group_ids ?? []).map(local),
        source: e.source,
        description: e.description ?? undefined,
      }),
    ),
    rsvps: (rsvps.data ?? []).map(
      (r: any): Rsvp => ({
        eventId: r.event_id,
        userId: local(r.user_id),
        status: r.status,
        joinedAt: new Date(r.joined_at).getTime(),
        checkedIn: r.checked_in,
      }),
    ),
    following,
    followers,
    follows: followRows,
    posts: (posts.data ?? []).map(
      (p: any): Post => ({ id: p.id, authorId: local(p.author_id), eventId: p.event_id ?? undefined, emoji: p.emoji, color: p.color, caption: p.caption, createdAt: p.created_at, likes: 0 }),
    ),
    xp: myXp,
    xpByUser,
  };
}

export async function createProfile(uid: string, p: { name: string; emoji: string; color: string; interests: string[]; city: string; languages: string[]; appLanguage: AppLanguage }) {
  const base = p.name.trim().toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'user';
  const username = `${base.slice(0, 20).padEnd(3, 'x')}.${uid.slice(0, 4)}`;
  const { error } = await db().from('profiles').insert({
    id: uid,
    username,
    name: p.name.trim(),
    emoji: p.emoji,
    color: p.color,
    city: normaliseCity(p.city),
    languages: p.languages,
    interests: p.interests,
    app_language: p.appLanguage,
  });
  if (error) throw error;
}

export async function updateAppLanguage(uid: string, lang: AppLanguage) {
  const { error } = await db().from('profiles').update({ app_language: lang }).eq('id', uid);
  if (error) throw error;
}

const remoteId = (uid: string, id: string) => (id === ME ? uid : id);

export async function rpcJoin(eventId: string) {
  const { data, error } = await db().rpc('join_event', { p_event: eventId });
  if (error) throw error;
  return data as 'going' | 'waitlist';
}

export async function rpcLeave(eventId: string) {
  const { data, error } = await db().rpc('leave_event', { p_event: eventId });
  if (error) throw error;
  return (data as string | null) ?? undefined;
}

export async function rpcCheckIn(eventId: string) {
  const { data, error } = await db().rpc('check_in', { p_event: eventId });
  if (error) throw error;
  return data as number;
}

export async function rpcCreateEvent(uid: string, input: { title: string; interestId: string; venue: string; startsAt: string; capacity: number; language: string; visibility: Visibility; groupIds?: string[]; description?: string }) {
  const { data, error } = await db().rpc('create_event', {
    p_title: input.title,
    p_interest_id: input.interestId,
    p_venue: input.venue,
    p_starts_at: input.startsAt,
    p_capacity: input.capacity,
    p_language: input.language,
    p_visibility: input.visibility,
    p_group_ids: input.groupIds?.map((id) => remoteId(uid, id)) ?? null,
    p_description: input.description ?? null,
  });
  if (error) throw error;
  return data as string;
}

export async function setFollow(uid: string, userId: string, follow: boolean) {
  const q = db().from('follows');
  const { error } = follow
    ? await q.insert({ follower_id: uid, followee_id: userId })
    : await q.delete().eq('follower_id', uid).eq('followee_id', userId);
  if (error) throw error;
}
