-- Remove unused non-read privileges from public API roles in the shared Alex/Hamza database.
-- Keep intended public SELECT access on eala_player and player_lineup_status.

revoke truncate, references, trigger, maintain on table public.eala_player
  from anon, authenticated, public;
revoke all privileges on table public.eala_sync_runs
  from anon, authenticated, public;
revoke truncate, references, trigger, maintain on table public.player_lineup_status
  from anon, authenticated, public;
revoke all privileges on table public.player_page
  from anon, authenticated, public;

notify pgrst, 'reload schema';
