import type { EventItem, Interest, Post, Rsvp, User } from './types';

export const INTERESTS: Interest[] = [
  { id: 'running', emoji: '🏃', color: '#FF6B6B', minAttendees: 4, maxAttendees: 20, placeType: 'park' },
  { id: 'padel', emoji: '🎾', color: '#4ECDC4', minAttendees: 4, maxAttendees: 4, placeType: 'sports_club' },
  { id: 'yoga', emoji: '🧘', color: '#A78BFA', minAttendees: 5, maxAttendees: 15, placeType: 'yoga_studio' },
  { id: 'gym', emoji: '🏋️', color: '#F59E0B', minAttendees: 2, maxAttendees: 6, placeType: 'gym' },
  { id: 'golf', emoji: '⛳', color: '#22C55E', minAttendees: 2, maxAttendees: 4, placeType: 'golf_course' },
  { id: 'hiking', emoji: '🏔️', color: '#0EA5E9', minAttendees: 6, maxAttendees: 15, placeType: 'hiking_area' },
  { id: 'coffee', emoji: '☕', color: '#B45309', minAttendees: 3, maxAttendees: 6, placeType: 'cafe' },
  { id: 'startup', emoji: '🚀', color: '#EC4899', minAttendees: 4, maxAttendees: 30, placeType: 'coworking_space' },
  { id: 'cycling', emoji: '🚴', color: '#14B8A6', minAttendees: 4, maxAttendees: 15, placeType: 'park' },
  { id: 'boardgames', emoji: '🎲', color: '#8B5CF6', minAttendees: 3, maxAttendees: 8, placeType: 'cafe' },
  { id: 'football', emoji: '⚽', color: '#16A34A', minAttendees: 10, maxAttendees: 14, placeType: 'sports_complex' },
  { id: 'languages', emoji: '🗣️', color: '#F97316', minAttendees: 4, maxAttendees: 12, placeType: 'cafe' },
];

export const interestById = (id: string) => INTERESTS.find((i) => i.id === id) ?? INTERESTS[0];

export const SUGGESTED_CITIES = [
  'Almaty', 'Astana', 'Shymkent', 'Tashkent', 'Bishkek', 'Dubai', 'Istanbul',
  'London', 'Berlin', 'Paris', 'Moscow', 'New York', 'Singapore', 'Seoul',
];

export const SPOKEN_LANGUAGES: { code: string; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
  { code: 'kk', label: 'Қазақша' },
  { code: 'uz', label: "O'zbek" },
  { code: 'tr', label: 'Türkçe' },
  { code: 'de', label: 'Deutsch' },
  { code: 'fr', label: 'Français' },
  { code: 'es', label: 'Español' },
  { code: 'ar', label: 'العربية' },
  { code: 'zh', label: '中文' },
];

export const languageLabel = (code: string) =>
  SPOKEN_LANGUAGES.find((l) => l.code === code)?.label ?? code;

const PEOPLE: Omit<User, 'city'>[] = [
  { id: 'u1', name: 'Aigerim', username: 'aigerim.runs', emoji: '🦊', color: '#FFB4A2', bio: 'New in town, chasing sunrises 🌅', languages: ['kk', 'ru', 'en'], interests: ['running', 'yoga', 'coffee'] },
  { id: 'u2', name: 'Daniyar', username: 'dani.padel', emoji: '🐯', color: '#A0E7E5', bio: 'Padel 4x a week. Looking for a doubles partner!', languages: ['ru', 'kk'], interests: ['padel', 'gym', 'running'] },
  { id: 'u3', name: 'Sofia', username: 'sofia.builds', emoji: '🦄', color: '#FBC4E2', bio: 'Founder. Coffee chats > cold emails.', languages: ['en', 'ru'], interests: ['startup', 'coffee', 'yoga'], verified: true },
  { id: 'u4', name: 'Timur', username: 'timur.hikes', emoji: '🐻', color: '#B4F8C8', bio: 'Student. Mountains every weekend ⛰️', languages: ['kk', 'en'], interests: ['hiking', 'cycling', 'football'] },
  { id: 'u5', name: 'Madina', username: 'madina.yoga', emoji: '🐼', color: '#E0C3FC', bio: 'Yoga teacher & board game nerd', languages: ['ru', 'en'], interests: ['yoga', 'boardgames', 'languages'] },
  { id: 'u6', name: 'Arman', username: 'arman.golf', emoji: '🦁', color: '#FFE5A5', bio: 'Golf, startups and good espresso', languages: ['en', 'kk', 'ru'], interests: ['golf', 'startup', 'coffee'] },
  { id: 'u7', name: 'Leila', username: 'leila.moves', emoji: '🐬', color: '#B5DEFF', bio: 'Run club captain. All paces welcome!', languages: ['en', 'tr'], interests: ['running', 'cycling', 'languages'] },
  { id: 'u8', name: 'Nurlan', username: 'nurlan.fc', emoji: '🐺', color: '#C1F0C1', bio: 'Sunday football organiser', languages: ['kk', 'ru'], interests: ['football', 'gym', 'boardgames'] },
  { id: 'org1', name: 'City University', username: 'cityuni', emoji: '🎓', color: '#C7D2FE', bio: 'Official page. Events for students and guests.', languages: ['en', 'kk', 'ru'], interests: ['startup', 'languages', 'football'], verified: true, isOrg: true },
];

export function seedUsers(city: string): User[] {
  return PEOPLE.map((p) => ({ ...p, city }));
}

/** Returns an ISO date `days` from today at hh:mm local time. */
function at(days: number, hh: number, mm = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
}

export function seedEvents(city: string): EventItem[] {
  const e = (p: Omit<EventItem, 'city' | 'durationMin' | 'minAttendees'> & { durationMin?: number; minAttendees?: number }): EventItem => ({
    durationMin: 90,
    minAttendees: interestById(p.interestId).minAttendees,
    city,
    ...p,
  });
  return [
    e({ id: 'e1', title: 'Sunrise 5K run', interestId: 'running', hostId: 'u7', venue: 'Central Park, main gate', startsAt: at(1, 7), capacity: 20, language: 'en', visibility: 'public', source: 'user', description: 'Easy pace, coffee after ☕' }),
    e({ id: 'e2', title: 'Doubles padel: need 1 more!', interestId: 'padel', hostId: 'u2', venue: 'Padel Arena', startsAt: at(2, 19), capacity: 4, language: 'ru', visibility: 'public', source: 'user' }),
    e({ id: 'e3', title: 'Founders coffee chat', interestId: 'coffee', hostId: 'u3', venue: 'Bloom Coffee Roasters', startsAt: at(3, 10), durationMin: 60, capacity: 6, language: 'en', visibility: 'public', source: 'user', description: 'Bring your idea, leave with 5 new friends.' }),
    e({ id: 'e4', title: 'Weekend mountain hike', interestId: 'hiking', hostId: 'u4', venue: 'Trailhead parking', startsAt: at(5, 8), durationMin: 300, capacity: 15, language: 'kk', visibility: 'public', source: 'user' }),
    e({ id: 'e5', title: 'Board game night', interestId: 'boardgames', hostId: 'u5', venue: 'Meeple Café', startsAt: at(2, 20), durationMin: 180, capacity: 8, language: 'ru', visibility: 'public', source: 'user' }),
    e({ id: 'e6', title: 'Startup pitch evening for students', interestId: 'startup', hostId: 'org1', venue: 'City University, Hall B', startsAt: at(6, 18), durationMin: 120, capacity: 30, language: 'en', visibility: 'public', source: 'user', description: 'Official event. Free pizza 🍕' }),
    e({ id: 'e7', title: 'Sunday football 7v7', interestId: 'football', hostId: 'u8', venue: 'Arena Sports Complex', startsAt: at(4, 11), capacity: 14, language: 'kk', visibility: 'public', source: 'user' }),
    e({ id: 'e8', title: 'Language exchange: EN ⇄ RU', interestId: 'languages', hostId: 'u5', venue: 'Book & Bean', startsAt: at(1, 19), capacity: 12, language: 'en', visibility: 'public', source: 'user' }),
  ];
}

export function seedRsvps(): Rsvp[] {
  const r = (eventId: string, ids: string[]): Rsvp[] =>
    ids.map((userId, i) => ({ eventId, userId, status: 'going', joinedAt: i }));
  return [
    ...r('e1', ['u7', 'u1', 'u4', 'u2']),
    ...r('e2', ['u2', 'u6', 'u8']),
    ...r('e3', ['u3', 'u6', 'u1']),
    ...r('e4', ['u4', 'u7', 'u8', 'u1', 'u5']),
    ...r('e5', ['u5', 'u8']),
    ...r('e6', ['org1', 'u3', 'u4', 'u6']),
    ...r('e7', ['u8', 'u4', 'u2']),
    ...r('e8', ['u5', 'u7', 'u1']),
  ];
}

export function seedPosts(): Post[] {
  const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
  return [
    { id: 'p1', authorId: 'u7', eventId: 'e1', emoji: '🌅', color: '#FFD6A5', caption: 'Last week’s sunrise run was unreal. 14 of us!', createdAt: ago(3), likes: 42 },
    { id: 'p2', authorId: 'u2', emoji: '🎾', color: '#A0E7E5', caption: 'Won my first padel tournament 🏆 thanks to everyone I met here', createdAt: ago(8), likes: 87 },
    { id: 'p3', authorId: 'u4', emoji: '🏔️', color: '#B5DEFF', caption: 'Summit selfie with people I met 2 hours earlier 😂', createdAt: ago(20), likes: 120 },
    { id: 'p4', authorId: 'u3', emoji: '☕', color: '#FDE2C3', caption: 'Found my co-founder at a coffee chat. Not joking.', createdAt: ago(30), likes: 64 },
    { id: 'p5', authorId: 'u5', emoji: '🎲', color: '#E0C3FC', caption: 'Board game night got very competitive', createdAt: ago(50), likes: 33 },
  ];
}
