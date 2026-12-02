# Connect

A playful social app for meeting people in real life by doing things together: running, padel, yoga, coffee chats, startups, hiking and more. People match by **interest, city and language**, and the app creates events by itself at top-rated places when enough people nearby want to go.

Built with Expo (React Native) for iPhone, Android and web.

## What works today (MVP, demo mode)

- **Onboarding:** app language (English, Русский, Қазақша), name and avatar, interests, any city, spoken languages.
- **Home:** stories-style interest row, weekly streak and level, auto-events made for you, events this week, posts from people.
- **Explore:** search events and people, filter by interest, date and language.
- **Create:** any activity, place, day and time, capacity, language, and visibility (public, connections only, or selected people).
- **One-tap join and leave**, with a waitlist and automatic promotion when a spot opens.
- **Check in** at an event for XP, then "Met at" suggestions to follow the people you met.
- **Gamification:** XP, levels, weekly streaks, badges, weekly leaderboard.
- **Profiles:** stats, level, badges, interests, photos, follow button.

Demo mode keeps everything on the device and fills the chosen city with sample people and events, so the app looks alive anywhere. The Supabase backend is designed (see `supabase/migrations`) but not connected yet.

## Project layout

| Path | What it is |
| --- | --- |
| `app/` | Screens (Expo Router): onboarding, tabs, event and user pages |
| `components/` | Shared UI: buttons, chips, event card, profile, toasts |
| `lib/i18n.ts` | All text in English, Russian and Kazakh |
| `lib/rsvp.ts` | One-tap join, waitlist and promotion |
| `lib/game.ts` | XP, levels, streaks and badges |
| `lib/autoEvents.ts` | Venue ranking and the auto-event planner |
| `lib/store.tsx` | App state (demo data, saved on the device) |
| `supabase/migrations/` | Database schema, access rules and join/leave functions |
| `tests/` | Unit tests for the core logic |

## Run it

```bash
npm install
npm run web        # open in a browser
npm start          # scan the QR code with Expo Go on your phone
npm test           # unit tests
npm run typecheck
```

## Next steps

1. Connect Supabase: auth (phone, Apple, Google), then move the store's actions onto the schema.
2. Google Places for real venues, and a nightly Edge Function that runs `planCity` for every city.
3. Push notifications, event photo albums, organisation pages, report and block.
