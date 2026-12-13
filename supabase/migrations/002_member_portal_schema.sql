-- APO Ministries & TGCI Member Portal Schema
-- Applied to Supabase project sikcrzynnfahmacvrsav

-- 1. Member Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  date_of_birth date,
  birthday_celebration_opt_in boolean not null default true,
  location text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dob date;
  v_bday_opt boolean;
begin
  begin
    v_dob := nullif(new.raw_user_meta_data->>'date_of_birth', '')::date;
  exception when others then
    v_dob := null;
  end;

  if new.raw_user_meta_data ? 'birthday_celebration_opt_in' then
    v_bday_opt := coalesce((new.raw_user_meta_data->>'birthday_celebration_opt_in')::boolean, true);
  else
    v_bday_opt := true;
  end if;

  insert into public.profiles (
    id, full_name, email, date_of_birth, birthday_celebration_opt_in, location, avatar_url
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    v_dob,
    v_bday_opt,
    nullif(new.raw_user_meta_data->>'location', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  )
  on conflict (id) do update set
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    email = coalesce(excluded.email, public.profiles.email),
    date_of_birth = coalesce(excluded.date_of_birth, public.profiles.date_of_birth),
    location = coalesce(excluded.location, public.profiles.location),
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Personal Reminders
create table if not exists public.member_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  reminder_date date not null,
  reminder_time text,
  category text not null default 'Personal',
  notes text,
  is_completed boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.member_reminders enable row level security;

drop policy if exists "Members manage own reminders" on public.member_reminders;
create policy "Members manage own reminders"
  on public.member_reminders for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Upcoming Church Events
create table if not exists public.church_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null,
  event_time text,
  location text not null default 'The Gardener''s Church Int''l, Behind TSB, Idye, Makurdi',
  category text not null default 'Service',
  description text,
  created_at timestamptz not null default now()
);

alter table public.church_events enable row level security;

drop policy if exists "Authenticated members can view church events" on public.church_events;
create policy "Authenticated members can view church events"
  on public.church_events for select
  using (auth.role() = 'authenticated');

-- 4. Bible Quiz Attempts
create table if not exists public.bible_quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_topic text not null,
  score integer not null check (score >= 0),
  total_questions integer not null check (total_questions > 0),
  completed_at timestamptz not null default now()
);

alter table public.bible_quiz_attempts enable row level security;

drop policy if exists "Members view own quiz attempts" on public.bible_quiz_attempts;
create policy "Members view own quiz attempts"
  on public.bible_quiz_attempts for select
  using (auth.uid() = user_id);

drop policy if exists "Members insert own quiz attempts" on public.bible_quiz_attempts;
create policy "Members insert own quiz attempts"
  on public.bible_quiz_attempts for insert
  with check (auth.uid() = user_id);

-- 5. Member Tithes (Strictly private per member)
create table if not exists public.member_tithes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'NGN',
  tithe_date date not null default current_date,
  month_label text,
  payment_method text not null default 'Bank Transfer',
  reference text,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.member_tithes enable row level security;

drop policy if exists "Members manage own tithes" on public.member_tithes;
create policy "Members manage own tithes"
  on public.member_tithes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Prayer Requests (Supports truly anonymous submissions)
create table if not exists public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  is_anonymous boolean not null default true,
  requester_name text not null default 'Anonymous',
  category text not null default 'General',
  request_text text not null,
  created_at timestamptz not null default now()
);

alter table public.prayer_requests enable row level security;

drop policy if exists "Authenticated members can submit prayer requests" on public.prayer_requests;
create policy "Authenticated members can submit prayer requests"
  on public.prayer_requests for insert
  with check (
    auth.role() = 'authenticated'
    and (
      (is_anonymous = true and user_id is null)
      or (is_anonymous = false and user_id = auth.uid())
    )
  );

drop policy if exists "Members can view own named prayer requests" on public.prayer_requests;
create policy "Members can view own named prayer requests"
  on public.prayer_requests for select
  using (auth.uid() = user_id and is_anonymous = false);

-- 7. Avatars Storage Bucket (Strict 5MB limit, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
