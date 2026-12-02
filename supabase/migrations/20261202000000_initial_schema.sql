-- Connect: initial schema (see the product spec, "Data model").
-- The app currently runs in demo mode with local data; this schema is what the Supabase backend will use.

create extension if not exists postgis;

-- ---------- Reference data ----------
create table cities (
  id bigint generated always as identity primary key,
  name text not null,
  country text not null,
  location geography(point) not null,
  timezone text not null,
  unique (name, country)
);

create table interests (
  id text primary key,                -- 'running', 'padel', ...
  emoji text not null,
  min_attendees int not null check (min_attendees > 0),
  max_attendees int not null check (max_attendees >= min_attendees),
  default_duration_min int not null default 90,
  place_type text not null            -- Google Places type used for auto-event venues
);

-- ---------- People ----------
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9._]{3,30}$'),
  display_name text not null,
  avatar_url text,
  avatar_emoji text,
  bio text not null default '',
  city_id bigint references cities,
  home_location geography(point),
  languages text[] not null default '{}',
  app_language text not null default 'en' check (app_language in ('en', 'ru', 'kk')),
  xp int not null default 0,
  level int not null default 1,
  verified boolean not null default false,
  is_private boolean not null default false,
  who_can_invite text not null default 'everyone' check (who_can_invite in ('everyone', 'following', 'nobody')),
  who_can_message text not null default 'following' check (who_can_message in ('everyone', 'following', 'nobody')),
  created_at timestamptz not null default now()
);

create table user_interests (
  user_id uuid references profiles on delete cascade,
  interest_id text references interests,
  skill_level smallint check (skill_level between 1 and 5),
  notify boolean not null default true, -- "follow this interest" for auto-event alerts
  primary key (user_id, interest_id)
);

create table follows (
  follower_id uuid references profiles on delete cascade,
  followee_id uuid references profiles on delete cascade,
  status text not null default 'accepted' check (status in ('pending', 'accepted')),
  met_at_event_id uuid,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table blocks (
  blocker_id uuid references profiles on delete cascade,
  blocked_id uuid references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- ---------- Organisations ----------
create table organisations (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  logo_url text,
  type text not null check (type in ('company', 'university', 'club', 'other')),
  email_domain text,                  -- members verify with an email on this domain
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table org_members (
  org_id uuid references organisations on delete cascade,
  user_id uuid references profiles on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  verified_member boolean not null default false,
  primary key (org_id, user_id)
);

-- ---------- Custom groups (audiences for events) ----------
create table groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  name text not null
);

create table group_members (
  group_id uuid references groups on delete cascade,
  user_id uuid references profiles on delete cascade,
  primary key (group_id, user_id)
);

-- ---------- Venues and events ----------
create table venues (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('google', 'foursquare', 'manual')),
  provider_place_id text,
  name text not null,
  location geography(point) not null,
  address text,
  rating numeric(2, 1),
  review_count int not null default 0,
  price_level smallint,
  opening_hours jsonb,
  is_public_place boolean not null default true,
  avg_event_rating numeric(3, 2),
  event_ratings int not null default 0,
  refreshed_at timestamptz not null default now(),
  unique (provider, provider_place_id)
);

create table events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  interest_id text not null references interests,
  host_user_id uuid references profiles,
  org_id uuid references organisations,
  venue_id uuid references venues,
  venue_text text,
  city_id bigint not null references cities,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity int not null check (capacity > 0),
  min_attendees int not null default 1,
  language text not null,
  visibility text not null default 'public' check (visibility in ('public', 'connections', 'group', 'org_members')),
  group_id uuid references groups,
  source text not null default 'user' check (source in ('user', 'auto')),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled', 'done')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index events_city_time on events (city_id, starts_at) where status = 'scheduled';
create index events_interest_time on events (interest_id, starts_at);

alter table follows add constraint follows_met_at_fk foreign key (met_at_event_id) references events on delete set null;

create table rsvps (
  event_id uuid references events on delete cascade,
  user_id uuid references profiles on delete cascade,
  status text not null check (status in ('going', 'waitlist', 'attended', 'no_show')),
  joined_at timestamptz not null default now(),
  checked_in_at timestamptz,
  primary key (event_id, user_id)
);
create index rsvps_waitlist on rsvps (event_id, joined_at) where status = 'waitlist';

create table invites (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events on delete cascade,
  from_user_id uuid not null references profiles on delete cascade,
  to_user_id uuid references profiles on delete cascade,
  to_group_id uuid references groups on delete cascade,
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  check ((to_user_id is null) <> (to_group_id is null))
);

-- Demand signals for the auto-event planner
create table interest_signals (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles on delete cascade,
  interest_id text not null references interests,
  city_id bigint not null references cities,
  type text not null check (type in ('availability', 'would_join_if')),
  weekday smallint check (weekday between 0 and 6),
  hour smallint check (hour between 0 and 23),
  created_at timestamptz not null default now()
);

-- ---------- Content ----------
create table posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles on delete cascade,
  event_id uuid references events on delete set null,
  caption text not null default '',
  media jsonb not null default '[]',
  type text not null default 'photo' check (type in ('photo', 'story')),
  expires_at timestamptz,             -- stories: created_at + 24h
  created_at timestamptz not null default now()
);

create table post_tags (
  post_id uuid references posts on delete cascade,
  tagged_user_id uuid references profiles on delete cascade,
  primary key (post_id, tagged_user_id)
);

-- ---------- Gamification ----------
create table badges (
  id text primary key,
  emoji text not null,
  rule jsonb not null
);

create table user_badges (
  user_id uuid references profiles on delete cascade,
  badge_id text references badges,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create table xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles on delete cascade,
  amount int not null,
  reason text not null,
  ref_id uuid,
  created_at timestamptz not null default now()
);

-- ---------- Safety ----------
create table reviews (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events on delete cascade,
  reviewer_id uuid not null references profiles on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  flagged_user_id uuid references profiles,
  created_at timestamptz not null default now(),
  unique (event_id, reviewer_id)
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles on delete cascade,
  target_type text not null check (target_type in ('user', 'event', 'post')),
  target_id uuid not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'reviewed', 'actioned')),
  created_at timestamptz not null default now()
);

-- ---------- Row-level security ----------
alter table profiles enable row level security;
alter table follows enable row level security;
alter table events enable row level security;
alter table rsvps enable row level security;
alter table posts enable row level security;

create policy "profiles are readable" on profiles for select using (true);
create policy "edit own profile" on profiles for update using (auth.uid() = id);

create policy "see own follows" on follows for select using (auth.uid() in (follower_id, followee_id) or status = 'accepted');
create policy "follow as yourself" on follows for insert with check (auth.uid() = follower_id);
create policy "unfollow as yourself" on follows for delete using (auth.uid() = follower_id);

-- Who can see an event: public, or you follow the host (connections), or you are in its group or organisation.
create function can_see_event(e events) returns boolean language sql stable security definer set search_path = public as $$
  select
    e.host_user_id = auth.uid()
    or (e.visibility = 'public' and not exists (select 1 from blocks b where b.blocker_id = e.host_user_id and b.blocked_id = auth.uid()))
    or (e.visibility = 'connections' and exists (select 1 from follows f where f.follower_id = auth.uid() and f.followee_id = e.host_user_id and f.status = 'accepted'))
    or (e.visibility = 'group' and exists (select 1 from group_members g where g.group_id = e.group_id and g.user_id = auth.uid()))
    or (e.visibility = 'org_members' and exists (select 1 from org_members m where m.org_id = e.org_id and m.user_id = auth.uid() and m.verified_member));
$$;

create policy "visible events" on events for select using (can_see_event(events));
create policy "create own events" on events for insert with check (auth.uid() = host_user_id and source = 'user');
create policy "edit own events" on events for update using (auth.uid() = host_user_id);

create policy "see rsvps of visible events" on rsvps for select using (exists (select 1 from events e where e.id = event_id and can_see_event(e)));
-- Joining and leaving go through the join_event / leave_event functions below, so capacity is enforced.

create policy "read posts" on posts for select using (expires_at is null or expires_at > now());
create policy "write own posts" on posts for insert with check (auth.uid() = author_id);
create policy "delete own posts" on posts for delete using (auth.uid() = author_id);

-- ---------- One-tap join / cancel with automatic waitlist promotion ----------
create function join_event(p_event uuid) returns text language plpgsql security definer set search_path = public as $$
declare
  cap int;
  going int;
  st text;
begin
  select capacity into cap from events where id = p_event and status = 'scheduled' for update;
  if cap is null then raise exception 'event not found'; end if;
  select status into st from rsvps where event_id = p_event and user_id = auth.uid();
  if st is not null then return st; end if;
  select count(*) into going from rsvps where event_id = p_event and status = 'going';
  st := case when going < cap then 'going' else 'waitlist' end;
  insert into rsvps (event_id, user_id, status) values (p_event, auth.uid(), st);
  return st;
end $$;

create function leave_event(p_event uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare
  was text;
  promoted uuid;
begin
  perform 1 from events where id = p_event for update;
  delete from rsvps where event_id = p_event and user_id = auth.uid() returning status into was;
  if was = 'going' then
    select user_id into promoted from rsvps
      where event_id = p_event and status = 'waitlist' order by joined_at limit 1;
    if promoted is not null then
      update rsvps set status = 'going' where event_id = p_event and user_id = promoted;
    end if;
  end if;
  return promoted; -- the app sends this person a "you're in!" push
end $$;
