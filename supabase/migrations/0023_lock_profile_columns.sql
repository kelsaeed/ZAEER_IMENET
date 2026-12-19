-- ─── Players may only edit the harmless parts of their profile ───────────
-- Run AFTER 0001..0022. Idempotent.
--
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
