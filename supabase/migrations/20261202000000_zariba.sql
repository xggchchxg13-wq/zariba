-- زريبه: الجداول. كل الكتابة بتعدّي على دالة السيرفر "zariba"، والمتصفح بيقرا بس اللي مسموح له.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text unique not null check (char_length(name) between 1 and 14),
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, new.raw_user_meta_data ->> 'name');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.rooms (
  code text primary key,
  host uuid not null references public.profiles on delete cascade,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'done')),
  options jsonb not null default '{}',
  players jsonb not null default '[]',
  game_id uuid,
  updated_at timestamptz not null default now()
);

-- الحالة الكاملة للجيم (فيها فلوس الكل) ومحدش يقراها إلا بعد ما الجيم يخلص
create table public.games (
  id uuid primary key default gen_random_uuid(),
  room_code text,
  player_ids uuid[] not null,
  players jsonb not null,
  options jsonb not null,
  state jsonb not null,
  seq int not null default 0,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  winner_ids uuid[],
  scores jsonb
);
create index games_players_idx on public.games using gin (player_ids);

-- اللي كل لاعب يشوفه بس
create table public.game_views (
  game_id uuid not null references public.games on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  view jsonb not null,
  seq int not null,
  primary key (game_id, user_id)
);

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.games enable row level security;
alter table public.game_views enable row level security;

create policy "names are visible" on public.profiles for select to authenticated using (true);
create policy "rooms are visible" on public.rooms for select to authenticated using (true);
create policy "finished games for their players" on public.games for select to authenticated
  using (ended_at is not null and (select auth.uid()) = any (player_ids));
create policy "own view only" on public.game_views for select to authenticated
  using (user_id = (select auth.uid()));

alter publication supabase_realtime add table public.rooms, public.game_views;
-- المشاريع الجديدة في Supabase ما بتدّيش صلاحيات للجداول أوتوماتيك
grant usage on schema public to authenticated, service_role;
grant all on public.profiles, public.rooms, public.games, public.game_views to service_role;
grant select on public.profiles, public.rooms, public.games, public.game_views to authenticated;
-- صورة الحساب: كل لاعب يختار حيوان من حيوانات اللعبة
alter table public.profiles add column if not exists avatar text
  check (avatar in ('rooster','goose','cat','dog','sheep','goat','donkey','pig','cow','horse','rat'));
grant update (avatar) on public.profiles to authenticated;
create policy "players set their own picture" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
