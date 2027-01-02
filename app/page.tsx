import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getEalaDashboardFromSupabase } from "../lib/supabase";
import { getAsbClassic2027Guide } from "../lib/asb-classic-2027-feed";
import { getIndexableMatches, getUpcomingFixtures } from "../lib/matches";
import {
  applyAsbClassicDrawToNextMatch,
  applyAsbClassicOpeningTimeToNextMatch,
} from "../lib/next-match-time";
import { matchPageBySourceId } from "../lib/match-nav";
import { resultText } from "../lib/result";
import { homepageResultDescription, latestMatchTimestamp } from "../lib/result-meta";
import { ASB_CLASSIC_2027_OPENER_FALLBACK_ISO } from "../lib/season-notice";
import {
  eventOrganizer,
  matchEventDescription,
  sportsEventJsonLd,
} from "../lib/event-markup";
import { graphJsonLd, personJsonLd, websiteJsonLd } from "../lib/seo";
import { SHARE_IMAGE, SITE_NAME, absoluteUrl } from "../lib/site";
import BrandHero from "./components/brand-hero";
import CtaArrow from "./components/cta-arrow";
import JsonLd from "./components/json-ld";
import SeasonUpdate from "./components/season-update";
import SiteFooter from "./components/site-footer";
import SiteNav from "./components/site-nav";
import OddsWidget from "./odds-widget";
import RefreshOnInterval from "./refresh";
import ShareWidget from "./share-widget";

export const revalidate = 43200;

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://didalexwin.com";
  const data = await getEalaDashboardFromSupabase();
  const latest = data.latestMatch;
  const answer = resultText(latest);
  const scores = scoreRows(latest);
  const tournament = latest?.TournamentName
    ? formatTournament(latest.TournamentName)
    : "the latest match";
  const opponent = latestOpponent(latest);
  const round = latest ? roundText(latest.round_name) : "the latest match";
  const score = scores.eala
    .map((value, index) =>
      value && scores.opponent[index] ? value + "-" + scores.opponent[index] : null
    )
    .filter((value): value is string => Boolean(value))
    .join(", ");

  const resultTitle =
    answer === "YES"
      ? "Did Alex Win? Yes — Alex Eala beat " + opponent
      : answer === "NO"
        ? "Did Alex Win? No — Alex Eala lost to " + opponent
        : "Did Alex Win?";
  const description = homepageResultDescription({
    answer,
    opponent,
    score,
    tournament,
    round,
    playedAt: latestMatchTimestamp(latest),
  });

  return {
    title: { absolute: "Did Alex Win?" },
    description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "en_PH",
      url: siteUrl,
      siteName: SITE_NAME,
      title: resultTitle,
      description,
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: resultTitle,
      description,
      images: [SHARE_IMAGE.url],
    },
  };
}

function formatDate(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
    timeZoneName: "short",
  });
}

function formatDateTimeShort(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateRange(start: unknown, end: unknown) {
  if (typeof start !== "string" || !start) return "";
  const startDate = new Date(start);
  if (Number.isNaN(startDate.getTime())) return "";

  if (typeof end !== "string" || !end) {
    return formatDate(start);
  }

  const endDate = new Date(end);
  if (Number.isNaN(endDate.getTime())) return formatDate(start);

  return `${startDate.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  })} – ${endDate.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;
}

function nameLines(value: unknown) {
  const name = typeof value === "string" && value.trim() ? value.trim() : "Opponent";
  const parts = name.split(/\s+/);
  return {
    first: parts.shift() ?? name,
    surname: parts.join(" "),
  };
}

function displayPersonName(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "Opponent";
  if (value.trim().toUpperCase() === "TBA") return "TBA";
  return value
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((part) => {
      const hasLetters = /[A-Za-z]/.test(part);
      if (!hasLetters || part !== part.toUpperCase()) return part;
      return part
        .toLowerCase()
        .replace(/(^|[-'’])([a-z])/g, (_match, prefix, letter) => prefix + letter.toUpperCase());
    })
    .join(" ");
}


function latestOpponent(match: Record<string, unknown> | null) {
  if (!match) return "Opponent";
  const opponent = match.opponent;
  if (opponent && typeof opponent === "object") {
    const name = (opponent as Record<string, unknown>).fullName;
    if (typeof name === "string" && name.trim()) return name.trim();
  }
  const team1 = String(match.team_name_1 ?? "");
  const team2 = String(match.team_name_2 ?? "");
  if (/\bEALA\b/i.test(team1) && team2) return team2.replace(/\s+/g, " ").trim();
  if (/\bEALA\b/i.test(team2) && team1) return team1.replace(/\s+/g, " ").trim();
  return "Opponent";
}

function titleCase(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "—";
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replace(/\bUs\b/g, "US")
    .replace(/\bDc\b/g, "DC");
}

function formatTournament(value: unknown) {
  const text = titleCase(value);
  const withoutSponsor = text
    .replace(/\s+Presented By\s+.*?(?=\s+-\s+|$)/i, "")
    .trim();
  const concise = withoutSponsor.split(/\s+-\s+/)[0]?.trim() || withoutSponsor;
  if (concise === "Us Open") return "US Open";
  if (/^Asb Classic$/i.test(concise) || /^Auckland$/i.test(concise)) return "ASB Classic";
  return concise;
}

function parseScores(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return [];
  return value.trim().split(/\s+/).map((set) => {
    const parts = set.split("-");
    return {
      first: parts[0] ?? "",
      second: (parts[1] ?? "").replace(/\(.*/, ""),
    };
  });
}

function scoreRows(match: Record<string, unknown> | null) {
  if (!match) return { eala: [], opponent: [] };
  const sets = parseScores(match.scores);
  const ealaWon = typeof match.eala_won === "boolean" ? match.eala_won : null;
  const firstWins = sets.filter((set) => Number(set.first) > Number(set.second)).length;
  const secondWins = sets.filter((set) => Number(set.second) > Number(set.first)).length;
  const ealaIsFirst = ealaWon === true ? firstWins >= secondWins : ealaWon === false ? firstWins < secondWins : String(match.player_1) === "330332";
  return {
    eala: sets.map((set) => (ealaIsFirst ? set.first : set.second)),
    opponent: sets.map((set) => (ealaIsFirst ? set.second : set.first)),
  };
}

function roundText(round: unknown) {
  const map: Record<string, string> = {
    R128: "Round of 128",
    R64: "Round of 64",
    R32: "Round of 32",
    R16: "Round of 16",
    Q: "Quarterfinal",
    S: "Semifinal",
    F: "Final",
  };
  return map[String(round ?? "")] ?? String(round || "—");
}

export default async function Home() {
  const [data, matches, upcoming, asbClassic] = await Promise.all([
    getEalaDashboardFromSupabase(),
    getIndexableMatches(),
    getUpcomingFixtures(),
    getAsbClassic2027Guide(),
  ]);
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://didalexwin.com";
  const latest = data.latestMatch;
  const latestPage = matchPageBySourceId(matches, latest?.source_match_id) ?? matches[0] ?? null;
  const nextFixture = upcoming[0] ?? null;
  const nextMatch = applyAsbClassicDrawToNextMatch(
    applyAsbClassicOpeningTimeToNextMatch(
      data.nextMatch,
      asbClassic.openingMatchTimeIso
    ),
    asbClassic
  );
  const structuredData = graphJsonLd([
    websiteJsonLd(),
    personJsonLd(),
    ...(latestPage
      ? [
          sportsEventJsonLd({
            name: `Alexandra Eala vs ${latestPage.opponent}, ${latestPage.tournament} ${latestPage.round}`,
            description: matchEventDescription({
              opponent: latestPage.opponent,
              round: latestPage.round,
              tournament: latestPage.tournament,
              year: latestPage.seasonYear,
              locality: latestPage.eventLocality,
            }),
            startDate: latestPage.eventStartDate,
            locationName: latestPage.eventLocationName,
            locality: latestPage.eventLocality,
            country: latestPage.eventCountry,
            opponent: latestPage.opponent,
            completed: true,
            url: absoluteUrl(`/matches/${latestPage.slug}`),
            organizerName: eventOrganizer(latestPage.tournament, latestPage.tournamentLevel).name,
            organizerUrl: eventOrganizer(latestPage.tournament, latestPage.tournamentLevel).url,
          }),
        ].filter((node): node is NonNullable<typeof node> => Boolean(node))
      : []),
    ...(nextFixture
      ? [
          sportsEventJsonLd({
            name: `${nextFixture.tournament}${nextFixture.startDate?.match(/\b(20\d{2})\b/) ? ` ${nextFixture.startDate.match(/\b(20\d{2})\b/)?.[1]}` : ""}`,
            description: matchEventDescription({
              opponent: nextFixture.opponent,
              round: nextFixture.round,
              tournament: nextFixture.tournament,
              year: nextFixture.startDate?.match(/\b(20\d{2})\b/)?.[1]
                ? Number(nextFixture.startDate.match(/\b(20\d{2})\b/)?.[1])
                : null,
              locality: nextFixture.venue,
            }),
            startDate: nextFixture.matchStartIso ?? nextFixture.startDate,
            endDate: nextFixture.endDate,
            locationName: nextFixture.venue ?? "Auckland",
            locality: nextFixture.tournament === "ASB Classic" ? "Auckland" : nextFixture.venue,
            country: "NZ",
            opponent: nextFixture.opponent,
            completed: false,
            url: absoluteUrl("/schedule"),
            organizerName: eventOrganizer(nextFixture.tournament).name,
            organizerUrl: eventOrganizer(nextFixture.tournament).url,
          }),
        ].filter((node): node is NonNullable<typeof node> => Boolean(node))
      : []),
  ]);
  const answer = resultText(latest);
  const hasResult = answer === "YES" || answer === "NO";
  const won = answer === "YES";
  const scores = scoreRows(latest);
  const tournament = latest?.tournament as Record<string, unknown> | undefined;
  const shareScore = scores.eala
    .map((value, index) => value && scores.opponent[index] ? value + "-" + scores.opponent[index] : null)
    .filter((value): value is string => Boolean(value))
    .join(", ");

  return (
    <main className="page">
      <JsonLd data={structuredData} />
      <RefreshOnInterval matchStart={nextMatch?.matchStartIso ?? null} />

      <BrandHero answer={answer} />

      <SiteNav className="page-nav hero-nav" />

      <SeasonUpdate
        initialNow={Date.now()}
        scheduledAt={asbClassic.openingMatchTimeIso || ASB_CLASSIC_2027_OPENER_FALLBACK_ISO}
        openerArchived={asbClassic.results.length > 0}
      />

      <section className="result-section">
        <div className="result-card">
          <div className="match-main">
            <div className="match-context">
              <div className="section-label">TOURNAMENT</div>
              <div className="match-title">
                {latestPage ? (
                  <Link
                    href={`/matches/${latestPage.slug}`}
                    className="match-inline-link"
                    aria-label={`Alex Eala vs ${latestPage.opponent}, ${latestPage.tournament}`}
                  >
                    {latest?.TournamentName ? formatTournament(latest.TournamentName) : "Waiting for Eala match data"}
                  </Link>
                ) : (
                  latest?.TournamentName ? formatTournament(latest.TournamentName) : "Waiting for Eala match data"
                )}
              </div>
              <div className="match-date">{latest ? formatDateRange(tournament?.startDate ?? latest.StartDate, tournament?.endDate) : "Automatically updated"}</div>
              <div className="match-summary">
                {hasResult && <span className={`match-outcome ${won ? "win" : "loss"}`}>{won ? "WIN" : "LOSS"}</span>}
                <span className="match-played-date">{hasResult && (latest?.MatchTimeStamp || latest?.matchDate || latest?.match_start) ? `Played ${formatDateTimeShort(latest.MatchTimeStamp ?? latest.matchDate ?? latest.match_start)}` : hasResult ? "Match date unavailable" : "Result unavailable"}</span>
              </div>
            </div>
            <div className="match-details match-details-top">
              <div><span>ROUND</span><strong>{latest ? roundText(latest.round_name) : "—"}</strong></div>
              <div><span>SURFACE</span><strong>{latest?.Surface ? titleCase(latest.Surface) : "—"}</strong></div>
              <div><span>VENUE</span><strong>{latest?.city ? titleCase(latest.city) : "—"}</strong></div>
            </div>
          </div>
          {latestPage ? (
            <Link
              href={`/matches/${latestPage.slug}`}
              className="scoreboard scoreboard-link"
              aria-label={`Scoreline: Alex Eala vs ${latestPage.opponent}`}
            >
              <div className="scoreboard-head"><span></span><span>SET 1</span><span>SET 2</span><span>SET 3</span></div>
              <div className={`score-row ${hasResult && won ? "score-row-winner" : ""}`}>
                <div className="score-player"><strong>Alexandra Eala</strong>{hasResult && won && latest && <span className="winner-tag">WINNER</span>}</div>
                {[0,1,2].map((index)=><strong className="set-score" key={index}>{scores.eala[index] ?? "—"}</strong>)}
              </div>
              <div className={`score-row ${hasResult && !won ? "score-row-winner" : ""}`}>
                <div className="score-player"><strong>{displayPersonName(latestOpponent(latest))}</strong>{hasResult && !won && latest && <span className="winner-tag">WINNER</span>}</div>
                {[0,1,2].map((index)=><strong className="set-score" key={index}>{scores.opponent[index] ?? "—"}</strong>)}
              </div>
            </Link>
          ) : (
            <div className="scoreboard">
              <div className="scoreboard-head"><span></span><span>SET 1</span><span>SET 2</span><span>SET 3</span></div>
              <div className={`score-row ${hasResult && won ? "score-row-winner" : ""}`}>
                <div className="score-player"><strong>Alexandra Eala</strong>{hasResult && won && latest && <span className="winner-tag">WINNER</span>}</div>
                {[0,1,2].map((index)=><strong className="set-score" key={index}>{scores.eala[index] ?? "—"}</strong>)}
              </div>
              <div className={`score-row ${hasResult && !won ? "score-row-winner" : ""}`}>
                <div className="score-player"><strong>{displayPersonName(latestOpponent(latest))}</strong>{hasResult && !won && latest && <span className="winner-tag">WINNER</span>}</div>
                {[0,1,2].map((index)=><strong className="set-score" key={index}>{scores.opponent[index] ?? "—"}</strong>)}
              </div>
            </div>
          )}
        </div>
      </section>
      <ShareWidget
        result={answer}
        tournament={latest?.TournamentName ? formatTournament(latest.TournamentName) : "the latest match"}
        round={latest ? roundText(latest.round_name) : "the latest match"}
        opponent={latestOpponent(latest)}
        score={shareScore}
        siteUrl={siteUrl}
      />
      <section className="upcoming-section">
        <div className="section-heading-row upcoming-heading-row">
          <h2 className="section-heading">WHO DOES ALEX PLAY NEXT?</h2>
        </div>
        <div className="upcoming-card">
          <div className="upcoming-main">
            <div className="upcoming-title">
              {nextMatch ? displayPersonName(nextMatch.opponent) : "Waiting for next competitive scheduled fixture"}
            </div>
            <div className="upcoming-event">
              {nextMatch ? formatTournament(nextMatch.tournament) : "Next tournament information unavailable"}
            </div>
            <div className="upcoming-meta">
              <div><span>DATE</span><strong>{nextMatch?.date ?? "—"}</strong></div>
              <div><span>ROUND</span><strong>{nextMatch?.round ? roundText(nextMatch.round) : "—"}</strong></div>
              <div className="upcoming-time-box">
                <span>PH TIME</span>
                <strong>{nextMatch?.matchTimePhilippines ?? "TBA"}</strong>
              </div>
              <div className="upcoming-time-box">
                <span>UTC</span>
                <strong>{nextMatch?.matchTime ?? "TBA"}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      <aside className="guide-callout" aria-label="2027 ASB Classic guide">
        <p>
          <strong>Alex Eala opens 2027 in Auckland.</strong>{" "}
          {asbClassic.opponentKnown && asbClassic.opponentName
            ? `The draw was published on 2 January. The No. 3 seed plays ${asbClassic.opponentName} in the first round on ${asbClassic.openingMatchHomepageTime}.`
            : asbClassic.opponentQualifier || asbClassic.drawPublished
              ? `The draw was published on 2 January. The No. 3 seed plays a qualifier in the first round on ${asbClassic.openingMatchHomepageTime}. The opponent's name will be added once qualifying ends.`
              : `The No. 3 seed plays her first match at the ASB Classic on ${asbClassic.openingMatchHomepageTime}.`}
        </p>
        <Link className="action-cta" href="/tournaments/asb-classic-2027">
          Read the Alex Eala ASB Classic 2027 guide
          <CtaArrow />
        </Link>
        <Link className="action-cta" href="/schedule">
          See Alex Eala&apos;s fixtures and where to watch
          <CtaArrow />
        </Link>
      </aside>

      <OddsWidget nextMatch={nextMatch ? { tournament: nextMatch.tournament, opponent: nextMatch.opponent, matchTime: nextMatch.matchStartIso } : null} />
      <section className="recent-form-section">
        <div className="recent-form">
          <div className="recent-form-heading">
            <div>
              <span className="section-label">RECENT FORM</span>
              <strong>Last 5 competitive singles matches</strong>
            </div>
            <span className="recent-form-key">W = win · L = loss</span>
          </div>
          <div className="form-grid">
            {data.recentSingles.map((match) => {
              const name = nameLines(match.opponent);
              const matchPage = matchPageBySourceId(matches, match.sourceMatchId);
              const className = `form-match ${match.result === "W" ? "form-match-win" : "form-match-loss"}`;
              const content = (
                <>
                  <span className="form-result">{match.result}</span>
                  <div className="form-match-info">
                    <strong className="form-first-name">{name.first}</strong>
                    {name.surname && <strong className="form-surname">{name.surname}</strong>}
                    <span className="form-tournament">{formatTournament(match.tournament)}</span>
                    <span className="form-date">{match.date}</span>
                    {match.score && <small className="form-score">{match.score}</small>}
                  </div>
                </>
              );
              return matchPage ? (
                <Link
                  href={`/matches/${matchPage.slug}`}
                  className={className}
                  key={match.sourceMatchId}
                  aria-label={`Alex Eala vs ${matchPage.opponent}, ${matchPage.tournament}`}
                >
                  {content}
                </Link>
              ) : (
                <div className={className} key={match.sourceMatchId}>
                  {content}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-card section-card--red">
        <h2 className="section-title about-title">ABOUT ALEXANDRA EALA</h2>

        <div className="bio-layout">
          <div className="bio-image-wrap">
            <Image
              className="bio-image"
              src="/alex-bio.webp"
              alt="Alexandra Eala"
              width={360}
              height={321}
            />
          </div>
          <div className="bio-copy">
            <p>
              Alexandra Maniego Eala is a professional tennis player from the
              Philippines, born in Quezon City on 23 May 2005. She is left-handed
              and stands 1.75m tall.
            </p>
            <p>
              Her parents are Michael Eala and Rosemarie “Rizza” Maniego-Eala, a
              former SEA Games swimming medalist. They encouraged Alex to start
              playing tennis aged four, and she quickly showed promise.
            </p>
            <p>
              As a junior, Alex won girls’ doubles titles at the 2020 Australian
              Open and 2021 French Open. She also made her WTA Tour debut in Miami
              qualifying during 2021.
            </p>
            <p>
              It wouldn’t be too much longer before Eala tasted singles success,
              making history in the process. In 2022, she became the first Filipino
              player to win a junior Grand Slam singles title, capturing the US
              Open girls' championship.
            </p>
            <p>
              Her 2025 breakthrough included a semi-final run at the Miami Open,
              where she recorded wins over Madison Keys and Iga Swiatek. The same
              year, Alex made her first WTA final at Eastbourne, and her first WTA
              125 title in Guadalajara. The Miami Open performance also made her
              the first Filipina to reach a WTA 1000 semifinal.
            </p>
            <p>
              In 2026, Alex Eala won the Washington DC WTA 500, reached the fourth
              round of Wimbledon, and the third round of the US Open. Her results
              and performances have continued to establish Alex as one of the
              leading players on the WTA Tour.
            </p>
            <p>
              No wonder she’s winning fans all over the world, not only in her
              native Philippines.
            </p>
          </div>
        </div>
      </section>

      <section className="career-card">
        <div className="career-heading-row">
          <div>
            <h2 className="section-title">{new Date().getUTCFullYear()} SEASON RECORD</h2>
          </div>
          <span className="stats-updated">Last updated at {formatDateTime(data.lastUpdated)}</span>
        </div>
        <div className="stats-grid">
          <div className="stats-column"><h3>SINGLES</h3><div className="stats-list">
            <div><span>Match record</span><strong>{data.singlesRecord.wins}W – {data.singlesRecord.losses}L</strong></div>
            <div><span>Matches played</span><strong>{data.singlesRecord.wins + data.singlesRecord.losses}</strong></div>
            <div><span>Win rate</span><strong>{(data.singlesRecord.wins + data.singlesRecord.losses) ? ((data.singlesRecord.wins / (data.singlesRecord.wins + data.singlesRecord.losses)) * 100).toFixed(1) + "%" : "—"}</strong></div>
            <div><span>Titles</span><strong>{data.singlesTitles}</strong></div>
            <div className="stat-current"><span>Current ranking</span><strong>{data.singlesRank ? `No. ${data.singlesRank}` : "—"}</strong></div>
            {data.highestSinglesRank ? <div><span>Career high</span><strong>No. {data.highestSinglesRank}</strong></div> : null}
          </div></div>
          <div className="stats-column"><h3 className="doubles-heading">DOUBLES</h3><div className="stats-list">
            <div><span>Match record</span><strong>{data.doublesRecord.wins}W – {data.doublesRecord.losses}L</strong></div>
            <div><span>Matches played</span><strong>{data.doublesRecord.wins + data.doublesRecord.losses}</strong></div>
            <div><span>Win rate</span><strong>{(data.doublesRecord.wins + data.doublesRecord.losses) ? ((data.doublesRecord.wins / (data.doublesRecord.wins + data.doublesRecord.losses)) * 100).toFixed(1) + "%" : "—"}</strong></div>
            <div><span>Titles</span><strong>{data.doublesTitles}</strong></div>
            <div className="stat-current"><span>Current ranking</span><strong>{data.doublesRank ? `No. ${data.doublesRank}` : "—"}</strong></div>
            {data.highestDoublesRank ? <div><span>Career high</span><strong>No. {data.highestDoublesRank}</strong></div> : null}
          </div></div>
        </div>
      </section>

      <section className="section-card grand-slam-card">
        <div className="grand-slam-heading">
          <h2 className="section-title">CAREER GRAND SLAM RECORD (SINGLES)</h2>
        </div>
        <div className="grand-slam-grid">
          {[["Australian Open","SINGLES"],["French Open","SINGLES"],["Wimbledon","SINGLES"],["US Open","SINGLES"]].map(([slam])=>{
            const record=data.grandSlams[slam];
            return <div key={slam}>
              <h3>{slam}</h3>
              <div className="slam-list">
                <div><span>Match record</span><strong>{record ? `${record.wins}W – ${record.losses}L` : "—"}</strong></div>
                <div><span>Best result</span><strong>{record?.best ? `${roundText(record.best)}${record.bestYear ? ` · ${record.bestYear}` : ""}` : "—"}</strong></div>
              </div>
            </div>;
          })}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
