import { getEalaDashboardFromSupabase } from "./supabase";
import { getIndexableMatches, getUpcomingFixtures } from "./matches";
import { formatTournament, displayPersonName } from "./format";

export function latestResultFaqAnswer(summary: string) {
  return summary.replace(/^(Yes|No)\.\s+/, "");
}

export async function getFaqItems() {
  const [data, matches, upcoming] = await Promise.all([
    getEalaDashboardFromSupabase(),
    getIndexableMatches(),
    getUpcomingFixtures(),
  ]);
  const latest = matches[0] ?? null;
  const next = upcoming[0] ?? null;
  const seasonYear = new Date().getUTCFullYear();
  const record = `${data.singlesRecord.wins} wins and ${data.singlesRecord.losses} losses`;

  return [
    {
      question: "Did Alex Eala win her last match?",
      answer: latest
        ? latest.summary
        : "The latest completed singles result for Alexandra Eala is not available yet. Check back after her next match is recorded.",
    },
    {
      question: "What was Alex Eala's latest result?",
      answer: latest
        ? `${latestResultFaqAnswer(latest.summary)} That is her most recent completed singles match currently listed on DidAlexWin.`
        : "DidAlexWin updates Alexandra Eala's latest completed singles result automatically from WTA match data.",
    },
    {
      question: "Who does Alex Eala play next?",
      answer: next
        ? next.summary
        : data.nextMatch
          ? `Alexandra Eala's next listed event is ${formatTournament(data.nextMatch.tournament)}. Opponent: ${displayPersonName(data.nextMatch.opponent)}.`
          : "Alexandra Eala's next opponent has not been published yet. The schedule page will update when the draw is released.",
    },
    {
      question: "When does Alex Eala start the 2027 season?",
      answer:
        "Alexandra Eala is scheduled to open her 2027 season at the ASB Classic in Auckland, New Zealand, from 4 to 10 January 2027. First-round play begins on 4 January.",
    },
    {
      question: "What is Alex Eala's current ranking?",
      answer: data.singlesRank
        ? `Alexandra Eala is currently ranked No. ${data.singlesRank} in WTA singles${data.doublesRank ? ` and No. ${data.doublesRank} in doubles` : ""}.`
        : "Alexandra Eala's current WTA ranking will appear here when ranking data is available.",
    },
    {
      question: `What is Alex Eala's ${seasonYear} season record?`,
      answer: `From the available WTA match-history data, Alexandra Eala's ${seasonYear} singles record is ${record}, with ${data.singlesTitles} title${data.singlesTitles === 1 ? "" : "s"}.`,
    },
    {
      question: "Where is Alex Eala from?",
      answer:
        "Alexandra Maniego Eala is a professional tennis player from the Philippines. She was born in Quezon City on 23 May 2005.",
    },
    {
      question: "How often is DidAlexWin updated?",
      answer:
        "Match results, rankings and the upcoming schedule are refreshed automatically from the site's WTA data service. During live events the homepage also checks for updates more frequently.",
    },
  ];
}
