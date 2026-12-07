-- Restrict public API reads on Alexandra Eala tables to explicit safe columns.
-- raw_json remains available to trusted server-side ingestion through the database owner role,
-- but is no longer selectable by anon/authenticated publishable-key clients.

alter table public.eala_canonical_matches
  add column if not exists canonical_role text
    generated always as (nullif(raw_json ->> 'canonical_role', '')) stored,
  add column if not exists match_date text
    generated always as (nullif(raw_json ->> 'match_date', '')) stored,
  add column if not exists tournament_start text
    generated always as (nullif(raw_json ->> 'tournament_start', '')) stored,
  add column if not exists tournament_end text
    generated always as (nullif(raw_json ->> 'tournament_end', '')) stored,
  add column if not exists raw_match_timestamp text
    generated always as (
      coalesce(
        nullif(raw_json ->> 'MatchTimeStamp', ''),
        nullif(raw_json ->> 'matchDate', '')
      )
    ) stored,
  add column if not exists raw_opponent_name text
    generated always as (nullif(raw_json -> 'opponent' ->> 'fullName', '')) stored;

drop view if exists public.eala_canonical_matches_public;

revoke all privileges on table public.eala_rankings from anon, authenticated, public;
revoke all privileges on table public.eala_stats from anon, authenticated, public;
revoke all privileges on table public.eala_matches from anon, authenticated, public;
revoke all privileges on table public.eala_next_match from anon, authenticated, public;
revoke all privileges on table public.eala_season_stats from anon, authenticated, public;
revoke all privileges on table public.eala_canonical_matches from anon, authenticated, public;

grant select (
  id, player_id, ranking_type, ranking, ranking_date, updated_at
) on public.eala_rankings to anon, authenticated;

grant select (
  player_id, singles_wins, singles_losses, doubles_wins, doubles_losses,
  singles_titles, doubles_titles, highest_singles_ranking, highest_doubles_ranking,
  grand_slam_singles, grand_slam_doubles, updated_at
) on public.eala_stats to anon, authenticated;

grant select (
  event_id, player_id, match_start, status, category, tournament_name,
  tournament_slug, tournament_id, season_name, season_id, round_name,
  round_number, surface, winner_side, eala_side, eala_won, home_players,
  away_players, set_scores, duration_seconds, custom_id, updated_at, match_date
) on public.eala_matches to anon, authenticated;

grant select (
  player_id, tournament, round_name, opponent, match_start, surface, venue,
  tournament_start, tournament_end, source_event_id, updated_at, match_date
) on public.eala_next_match to anon, authenticated;

grant select (
  player_id, season_year, singles_wins, singles_losses, doubles_wins,
  doubles_losses, singles_titles, doubles_titles, grand_slam_singles,
  grand_slam_doubles, updated_at
) on public.eala_season_stats to anon, authenticated;

grant select (
  player_id, source, source_match_id, canonical_key, category, state,
  tournament_name, tournament_id, tournament_level, season_year, round_name,
  scheduled_at, played_at, opponent_name, eala_won, score, surface, venue,
  canonical_role, match_date, tournament_start, tournament_end,
  raw_match_timestamp, raw_opponent_name, source_seen_at, updated_at
) on public.eala_canonical_matches to anon, authenticated;

notify pgrst, 'reload schema';
