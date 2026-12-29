import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "../components/page-shell";
import SiteFooter from "../components/site-footer";
import JsonLd from "../components/json-ld";
import { winRate, roundText } from "../../lib/format";
import { getIndexableMatches } from "../../lib/matches";
import { graphJsonLd, pageMetadata, personJsonLd } from "../../lib/seo";
import { getEalaDashboardFromSupabase } from "../../lib/supabase";

export const revalidate = 43200;

export const metadata: Metadata = pageMetadata({
  title: "Alex Eala Season Record and Stats",
  description:
    "See Alexandra Eala's season record, win rate, ranking, titles and Grand Slam results. Updated from WTA match data.",
  path: "/stats",
});

export default async function StatsPage() {
  const [data, matches] = await Promise.all([
    getEalaDashboardFromSupabase(),
    getIndexableMatches(),
  ]);
  const seasonYear = new Date().getUTCFullYear();
  const years = [...new Set(matches.map((match) => match.seasonYear).filter((year): year is number => Boolean(year)))].sort((a, b) => b - a);

  return (
    <PageShell>
      <JsonLd data={graphJsonLd([personJsonLd()])} />
      <p className="eyebrow">SEASON RECORD</p>
      <h1 className="inner-title">Alex Eala {seasonYear} record and stats</h1>
      <p className="inner-lead">
        Alexandra Eala&apos;s singles and doubles record, ranking and Grand Slam results, calculated from the available WTA match-history data.
      </p>

      <section className="career-card">
        <div className="career-heading-row">
          <h2 className="section-title">{seasonYear} SEASON RECORD</h2>
        </div>
        <div className="stats-grid">
          <div className="stats-column">
            <h3>SINGLES</h3>
            <div className="stats-list">
              <div><span>Match record</span><strong>{data.singlesRecord.wins}W – {data.singlesRecord.losses}L</strong></div>
              <div><span>Matches played</span><strong>{data.singlesRecord.wins + data.singlesRecord.losses}</strong></div>
              <div><span>Win rate</span><strong>{winRate(data.singlesRecord.wins, data.singlesRecord.losses)}</strong></div>
              <div><span>Titles</span><strong>{data.singlesTitles}</strong></div>
              <div className="stat-current"><span>Current ranking</span><strong>{data.singlesRank ? `No. ${data.singlesRank}` : "—"}</strong></div>
            </div>
          </div>
          <div className="stats-column">
            <h3 className="doubles-heading">DOUBLES</h3>
            <div className="stats-list">
              <div><span>Match record</span><strong>{data.doublesRecord.wins}W – {data.doublesRecord.losses}L</strong></div>
              <div><span>Matches played</span><strong>{data.doublesRecord.wins + data.doublesRecord.losses}</strong></div>
              <div><span>Win rate</span><strong>{winRate(data.doublesRecord.wins, data.doublesRecord.losses)}</strong></div>
              <div><span>Titles</span><strong>{data.doublesTitles}</strong></div>
              <div className="stat-current"><span>Current ranking</span><strong>{data.doublesRank ? `No. ${data.doublesRank}` : "—"}</strong></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section-card grand-slam-card">
        <h2 className="section-title">CAREER GRAND SLAM RECORD (SINGLES)</h2>
        <div className="grand-slam-grid">
          {["Australian Open", "French Open", "Wimbledon", "US Open"].map((slam) => {
            const record = data.grandSlams[slam];
            return (
              <div key={slam}>
                <h3>{slam}</h3>
                <div className="slam-list">
                  <div><span>Match record</span><strong>{record ? `${record.wins}W – ${record.losses}L` : "—"}</strong></div>
                  <div><span>Best result</span><strong>{record?.best ? `${roundText(record.best)}${record.bestYear ? ` · ${record.bestYear}` : ""}` : "—"}</strong></div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {years.length > 0 && (
        <section className="section-card">
          <h2 className="section-title">SINGLES RESULTS BY SEASON</h2>
          <div className="stats-list">
            {years.map((year) => {
              const seasonMatches = matches.filter((match) => match.seasonYear === year);
              const wins = seasonMatches.filter((match) => match.won).length;
              const losses = seasonMatches.length - wins;
              return (
                <div key={year}>
                  <span>{year}</span>
                  <strong>{wins}W – {losses}L · {seasonMatches.length} matches</strong>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <p className="inner-nav-links">
        <Link href="/matches">Browse match results</Link>
        <Link href="/schedule">Upcoming schedule</Link>
      </p>
      <SiteFooter />
    </PageShell>
  );
}
