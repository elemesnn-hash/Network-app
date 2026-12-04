-- Connect: database schema for Supabase.
-- Run once in the Supabase SQL editor (or with `supabase db push`).
-- Everything the app writes that affects fairness (RSVPs, XP, check-ins) goes through
-- security-definer functions, so nobody can skip the queue or give themselves XP.

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9._]{3,30}$'),
  name text not null check (char_length(name) between 1 and 60),
  emoji text not null default '🙂',
  color text not null default '#E0C3FC',
  bio text not null default '' check (char_length(bio) <= 300),
  city text not null check (char_length(city) between 2 and 80),
  languages text[] not null default '{}',
  interests text[] not null default '{}',
  app_language text not null default 'en' check (app_language in ('en', 'ru', 'kk')),
  verified boolean not null default false,
  is_org boolean not null default false,
  who_can_invite text not null default 'everyone' check (who_can_invite in ('everyone', 'following', 'nobody')),
  created_at timestamptz not null default now()
);
create index profiles_city on public.profiles (lower(city));

-- ---------- Social graph ----------
create table public.follows (
  follower_id uuid references public.profiles on delete cascade,
  followee_id uuid references public.profiles on delete cascade,
  met_at_event_id uuid,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table public.blocks (
  blocker_id uuid references public.profiles on delete cascade,
  blocked_id uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- ---------- Events ----------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  description text check (char_length(description) <= 1000),
  interest_id text not null,
  host_id uuid references public.profiles on delete cascade,
  venue text not null check (char_length(venue) between 1 and 200),
  city text not null,
  starts_at timestamptz not null,
  duration_min int not null default 90 check (duration_min between 15 and 1440),
  capacity int not null check (capacity between 2 and 500),
  min_attendees int not null default 2,
  language text not null,
  visibility text not null default 'public' check (visibility in ('public', 'connections', 'group')),
  group_ids uuid[],
  source text not null default 'user' check (source in ('user', 'auto')),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  created_at timestamptz not null default now()
);
create index events_city_time on public.events (lower(city), starts_at) where status = 'scheduled';

alter table public.follows add constraint follows_met_at_fk
  foreign key (met_at_event_id) references public.events on delete set null;

create table public.rsvps (
  event_id uuid references public.events on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  status text not null check (status in ('going', 'waitlist')),
  joined_at timestamptz not null default clock_timestamp(),
  checked_in boolean not null default false,
  primary key (event_id, user_id)
);

-- ---------- Content ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles on delete cascade,
  event_id uuid references public.events on delete set null,
  caption text not null default '' check (char_length(caption) <= 1000),
  emoji text not null default '📸',
  color text not null default '#FFD6A5',
  created_at timestamptz not null default now()
);

-- ---------- Gamification ----------
create table public.xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  amount int not null,
  reason text not null,
  ref_id uuid,
  created_at timestamptz not null default now()
);
create index xp_events_user on public.xp_events (user_id, created_at);

-- ---------- Safety ----------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles on delete cascade default auth.uid(),
  target_type text not null check (target_type in ('user', 'event', 'post')),
  target_id uuid not null,
  reason text not null check (char_length(reason) <= 500),
  created_at timestamptz not null default now()
);

-- ---------- Visibility ----------
create function public.can_see_event(e public.events) returns boolean
language sql stable security definer set search_path = public as $$
  select
    e.host_id = auth.uid()
    or exists (select 1 from rsvps r where r.event_id = e.id and r.user_id = auth.uid())
    or (
      not exists (select 1 from blocks b where b.blocker_id = e.host_id and b.blocked_id = auth.uid())
      and (
        e.visibility = 'public'
        or (e.visibility = 'connections' and exists (select 1 from follows f where f.follower_id = auth.uid() and f.followee_id = e.host_id))
        or (e.visibility = 'group' and auth.uid() = any (e.group_ids))
      )
    );
$$;

-- ---------- Row-level security ----------
alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.events enable row level security;
alter table public.rsvps enable row level security;
alter table public.posts enable row level security;
alter table public.xp_events enable row level security;
alter table public.reports enable row level security;

create policy "signed-in users read profiles" on public.profiles for select to authenticated using (true);
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid() and verified = false and is_org = false);
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- verified and is_org can only be changed by an admin (see the trigger below)

create policy "read follows" on public.follows for select to authenticated using (true);
create policy "follow as yourself" on public.follows for insert to authenticated with check (follower_id = auth.uid());
create policy "unfollow as yourself" on public.follows for delete to authenticated using (follower_id = auth.uid());

create policy "own blocks" on public.blocks for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create policy "visible events" on public.events for select to authenticated using (public.can_see_event(events));
create policy "edit own events" on public.events for update to authenticated using (host_id = auth.uid()) with check (host_id = auth.uid() and source = 'user');
create policy "delete own events" on public.events for delete to authenticated using (host_id = auth.uid());
-- events are created with create_event() so the host joins and earns XP in one step

create policy "rsvps of visible events" on public.rsvps for select to authenticated
  using (exists (select 1 from public.events e where e.id = event_id and public.can_see_event(e)));

create policy "read posts" on public.posts for select to authenticated using (true);
create policy "write own posts" on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy "delete own posts" on public.posts for delete to authenticated using (author_id = auth.uid());

create policy "read xp" on public.xp_events for select to authenticated using (true);

create policy "file a report" on public.reports for insert to authenticated with check (reporter_id = auth.uid());

-- Users cannot make themselves verified or an organisation.
create function public.protect_profile_flags() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and (new.verified is distinct from old.verified or new.is_org is distinct from old.is_org) then
    raise exception 'verified and is_org can only be changed by an admin';
  end if;
  return new;
end $$;
create trigger profiles_protect_flags before update on public.profiles
  for each row execute function public.protect_profile_flags();

-- +20 XP for completing your profile
create function public.on_profile_created() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into xp_events (user_id, amount, reason) values (new.id, 20, 'profile');
  return new;
end $$;
create trigger profiles_xp after insert on public.profiles
  for each row execute function public.on_profile_created();

-- ---------- Actions ----------
create function public.create_event(
  p_title text, p_interest_id text, p_venue text, p_starts_at timestamptz, p_capacity int,
  p_language text, p_visibility text, p_group_ids uuid[] default null, p_description text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  new_id uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'create your profile first'; end if;
  if p_starts_at < now() then raise exception 'event must be in the future'; end if;
  insert into events (title, interest_id, host_id, venue, city, starts_at, capacity, min_attendees, language, visibility, group_ids, description)
  values (p_title, p_interest_id, me.id, p_venue, me.city, p_starts_at, p_capacity, least(p_capacity, 2), p_language, p_visibility,
          case when p_visibility = 'group' then p_group_ids end, p_description)
  returning id into new_id;
  insert into rsvps (event_id, user_id, status) values (new_id, me.id, 'going');
  insert into xp_events (user_id, amount, reason, ref_id) values (me.id, 20, 'create', new_id);
  return new_id;
end $$;

-- One-tap join: going if there's room, otherwise waitlist. Returns the status.
create function public.join_event(p_event uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  e events;
  going int;
  st text;
begin
  select * into e from events where id = p_event and status = 'scheduled' for update;
  if e.id is null or not can_see_event(e) then raise exception 'event not found'; end if;
  if e.starts_at + make_interval(mins => e.duration_min) < now() then raise exception 'event is over'; end if;
  select status into st from rsvps where event_id = p_event and user_id = auth.uid();
  if st is not null then return st; end if;
  select count(*) into going from rsvps where event_id = p_event and status = 'going';
  st := case when going < e.capacity then 'going' else 'waitlist' end;
  insert into rsvps (event_id, user_id, status) values (p_event, auth.uid(), st);
  if st = 'going' and not exists (select 1 from xp_events where user_id = auth.uid() and reason = 'join' and ref_id = p_event) then
    insert into xp_events (user_id, amount, reason, ref_id) values (auth.uid(), 5, 'join', p_event);
  end if;
  return st;
end $$;

-- One-tap cancel: frees the spot and promotes the first person on the waitlist. Returns who was promoted.
create function public.leave_event(p_event uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  was text;
  promoted uuid;
begin
  perform 1 from events where id = p_event for update;
  delete from rsvps where event_id = p_event and user_id = auth.uid() and not checked_in returning status into was;
  if was = 'going' then
    select user_id into promoted from rsvps
      where event_id = p_event and status = 'waitlist' order by joined_at limit 1;
    if promoted is not null then
      update rsvps set status = 'going' where event_id = p_event and user_id = promoted;
    end if;
  end if;
  return promoted;
end $$;

-- Check in at the event (from 1 hour before start until 3 hours after it ends): +50 XP, +30 the first time for an activity.
create function public.check_in(p_event uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  e events;
  gained int := 50;
begin
  select * into e from events where id = p_event;
  if not exists (select 1 from rsvps where event_id = p_event and user_id = auth.uid() and status = 'going' and not checked_in) then
    raise exception 'you are not going to this event';
  end if;
  if now() < e.starts_at - interval '1 hour' or now() > e.starts_at + make_interval(mins => e.duration_min) + interval '3 hours' then
    raise exception 'check-in opens 1 hour before the event';
  end if;
  if not exists (
    select 1 from rsvps r join events x on x.id = r.event_id
    where r.user_id = auth.uid() and r.checked_in and x.interest_id = e.interest_id
  ) then
    gained := gained + 30;
  end if;
  update rsvps set checked_in = true where event_id = p_event and user_id = auth.uid();
  insert into xp_events (user_id, amount, reason, ref_id) values (auth.uid(), gained, 'attend', p_event);
  return gained;
end $$;

revoke execute on function public.create_event, public.join_event, public.leave_event, public.check_in from public, anon;
grant execute on function public.create_event, public.join_event, public.leave_event, public.check_in to authenticated;
