-- ─── Bot move ratings ────────────────────────────────────────────────────
-- Run AFTER 0001..0022. Idempotent.
--
-- The game's creator rates the bots' moves ("good" / "weak") while playing
-- them. The bots then avoid the weak moves and repeat the good ones.
--
-- 1) Only an admin may be an admin
-- --------------------------------
-- The "profiles update own" policy (0001) lets players update their own row,
-- and nothing limited WHICH columns: a signed-in player could set is_admin
-- on themselves, or their own rating, wins and streaks. Same fix as 0018:
-- take the blanket UPDATE away and grant back only the columns the app
-- writes. Admins are made with the service role (npm run seed:admin) or in
-- the SQL editor, and the stats are written by SECURITY DEFINER triggers;
-- neither is affected.

revoke update on public.profiles from anon;
revoke update on public.profiles from authenticated;
grant update (username, display_name, bio, avatar_url, theme_id, achievements)
  on public.profiles to authenticated;

-- 2) Ratings, for admins only
-- ---------------------------
create table if not exists public.bot_move_ratings (
  id         uuid primary key default gen_random_uuid(),
  level      text not null check (level in ('butterfly', 'monkey', 'lion')),
  -- Short keys of the position before and after the bot's turn (game/search.ts).
  before_key text not null check (length(before_key) <= 40),
  after_key  text not null check (length(after_key) <= 40),
  rating     text not null check (rating in ('good', 'weak')),
  -- The position (its pieces) and the move in full, so ratings outlive a
  -- change to the keys and can be used to tune the bots later.
  position   jsonb not null,
  move       jsonb not null,
  rated_by   uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (level, before_key, after_key)
);

drop trigger if exists bot_move_ratings_touch on public.bot_move_ratings;
create trigger bot_move_ratings_touch before update on public.bot_move_ratings
  for each row execute function public.touch_updated_at();

alter table public.bot_move_ratings enable row level security;

drop policy if exists bot_move_ratings_admin on public.bot_move_ratings;
create policy bot_move_ratings_admin on public.bot_move_ratings
  for all to authenticated
  using      (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

revoke all on public.bot_move_ratings from anon;
grant select, insert, update, delete on public.bot_move_ratings to authenticated;

-- 3) What the bots need to know
-- -----------------------------
-- The bots run in each player's browser, so every player's bot has to be told
-- which moves to avoid or repeat. This hands over the short keys only: not the
-- positions, not who rated, not when. One value, so no row limit applies.
create or replace function public.bot_lessons()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'level', level, 'before', before_key, 'after', after_key, 'rating', rating)), '[]'::jsonb)
  from (select * from public.bot_move_ratings order by updated_at desc limit 5000) r;
$$;

revoke all on function public.bot_lessons() from public;
grant execute on function public.bot_lessons() to anon, authenticated;
