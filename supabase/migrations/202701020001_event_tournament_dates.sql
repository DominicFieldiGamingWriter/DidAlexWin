-- Expose WTA StartDate values already stored in raw_json so Event markup can
-- use a tournament start when a historical match has no played_at timestamp.
-- Visible match dates stay on played_at / match_date and are unchanged.

alter table public.eala_canonical_matches
  drop column if exists tournament_start,
  drop column if exists tournament_end;

alter table public.eala_canonical_matches
  add column tournament_start text
    generated always as (
      coalesce(
        nullif(raw_json ->> 'tournament_start', ''),
        nullif(raw_json ->> 'StartDate', ''),
        nullif(raw_json -> 'tournament' ->> 'startDate', '')
      )
    ) stored,
  add column tournament_end text
    generated always as (
      coalesce(
        nullif(raw_json ->> 'tournament_end', ''),
        nullif(raw_json -> 'tournament' ->> 'endDate', '')
      )
    ) stored;

grant select (tournament_start, tournament_end)
  on public.eala_canonical_matches to anon, authenticated;

notify pgrst, 'reload schema';
