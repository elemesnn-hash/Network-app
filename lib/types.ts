export type AppLanguage = 'en' | 'ru' | 'kk';

export type Visibility = 'public' | 'connections' | 'group';

export interface Interest {
  id: string;
  emoji: string;
  color: string;
  minAttendees: number;
  maxAttendees: number;
  /** Google Places type used to find venues for auto-events. */
  placeType: string;
}

export interface User {
  id: string;
  name: string;
  username: string;
  emoji: string;
  color: string;
  bio: string;
  city: string;
  languages: string[];
  interests: string[];
  verified?: boolean;
  isOrg?: boolean;
}

export interface Venue {
  id: string;
  name: string;
  rating: number;
  reviewCount: number;
  distanceKm: number;
  openForSlot: boolean;
  pastEventRating?: number;
  pastEventRatings?: number;
}

export interface EventItem {
  id: string;
  title: string;
  interestId: string;
  hostId: string;
  venue: string;
  city: string;
  startsAt: string; // ISO
  durationMin: number;
  capacity: number;
  minAttendees: number;
  language: string;
  visibility: Visibility;
  groupIds?: string[];
  source: 'user' | 'auto';
  description?: string;
}

export type RsvpStatus = 'going' | 'waitlist';

export interface Rsvp {
  eventId: string;
  userId: string;
  status: RsvpStatus;
  joinedAt: number;
  checkedIn?: boolean;
}

export interface Post {
  id: string;
  authorId: string;
  eventId?: string;
  emoji: string;
  color: string;
  caption: string;
  createdAt: string;
  likes: number;
}

export interface XpEntry {
  amount: number;
  reason: string;
  at: string;
}

export interface Me extends User {
  appLanguage: AppLanguage;
  onboarded: boolean;
}
