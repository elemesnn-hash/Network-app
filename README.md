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

**Two modes:**
- **Live** (when built with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`): real accounts with email and password, and a shared Supabase database, so people in the same city see each other's events.
- **Demo** (no keys): everything stays on the device and the chosen city is filled with sample people and events.

## Project layout

| Path | What it is |
| --- | --- |
| `app/` | Screens (Expo Router): onboarding, tabs, event and user pages |
| `components/` | Shared UI: buttons, chips, event card, profile, toasts |
| `lib/i18n.ts` | All text in English, Russian and Kazakh |
| `lib/rsvp.ts` | One-tap join, waitlist and promotion |
| `lib/game.ts` | XP, levels, streaks and badges |
| `lib/autoEvents.ts` | Venue ranking and the auto-event planner |
| `lib/store.tsx` | App state for both modes |
| `lib/remote.ts`, `lib/supabase.ts` | Reading and writing Supabase |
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

## Set up the backend (once)

1. Create a Supabase project. Under Authentication → Sign In / Providers → Email, turn off "Confirm email" so people can sign up instantly.
2. Open the SQL editor, paste `supabase/migrations/20261202000000_initial_schema.sql` and run it.
3. In GitHub → Settings → Secrets and variables → Actions → Variables, add `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

## Website

Every push to `main` builds the web app and publishes it to GitHub Pages (`.github/workflows/deploy-web.yml`): https://elemesnn-hash.github.io/Network-app/

## Next steps

1. Google Places for real venues, and a nightly Edge Function that runs `planCity` for every city (auto-events are demo-only for now).
2. Phone, Apple and Google sign-in; push notifications; event photo albums; organisation pages; report and block screens.
3. App Store and Play Store builds with EAS.
