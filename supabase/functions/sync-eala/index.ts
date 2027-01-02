import postgres from "npm:postgres@3.4.7";

const EALA_ID = 330332;
const SYNC_LOCK_KEY = 330332;
const MATCH_PAGE_SIZE = 100;
const MAX_MATCH_PAGES = 100;
const MATCH_BATCH_SIZE = 100;
const WTA = "https://api.wtatennis.com/tennis";
const EXHIBITION_EVENT = /(exhibition|world tennis league|\bwtl\b|six kings|ultimate tennis showdown|\buts\b|hopman|kooyong|charity|game\.\s*set\.\s*celebrate|philippine arena|the six)/i;
const OFFICIAL_NATIONAL_TEAM = /(asian games|sea games|southeast asian games|olympic|united cup|billie jean king cup|fed cup)/i;

function isOfficialMatchName(name: unknown) {
  const text = String(name ?? "");
  if (OFFICIAL_NATIONAL_TEAM.test(text)) return true;
  return !EXHIBITION_EVENT.test(text);
}
const db = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, ssl: "require", types: { json: { to: 114, from: [114, 3802], serialize: (value: unknown) => value, parse: (value: string) => JSON.parse(value) } } });
const q = (text: string, params: unknown[] = []) => db.unsafe(text, params);

type Row = Record<string, unknown>;
const text = (v: unknown) => typeof v === "string" ? v : "";
const num = (v: unknown) => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const parsed = Number(v);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};
function records(payload: unknown, key = ""): Row[] {
  if (Array.isArray(payload)) return payload.filter((v): v is Row => !!v && typeof v === "object");
  if (!payload || typeof payload !== "object") return [];
  const o = payload as Row;
  const v = key ? o[key] : o.content ?? o.matches ?? o.players ?? o.events;
  return Array.isArray(v) ? v.filter((x): x is Row => !!x && typeof x === "object") : [];
}
function dateOnly(value: unknown) {
  const s=text(value);
  if(!s || Number.isNaN(Date.parse(s)))return "";
  return new Date(s).toISOString().slice(0,10);
}
function inclusiveDateEnd(value: unknown) {
  const s=text(value);
  if(!s)return Number.NaN;
  const inclusive=/^\d{4}-\d{2}-\d{2}$/.test(s) ? s+"T23:59:59.999Z" : s;
  return Date.parse(inclusive);
}
const ASB_CLASSIC_2027_OPENING_ISO = "2027-01-05T04:30:00.000Z";
function isoTimestamp(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  const raw = typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
  if (!raw) return null;
  const normalized = raw.includes("T") || raw.includes("GMT") ? raw : raw.replace(" ", "T");
  const withOffset = /[+-]\d{2}$/.test(normalized) ? normalized + ":00" : normalized;
  const parsed = Date.parse(withOffset);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}
function isOpenerRound(round: string | null | undefined) {
  const value = String(round ?? "").trim().toUpperCase();
  return !value || value === "TBA" || value === "R32" || value === "1";
}
function isQualifierOpponent(name: unknown) {
  return /^qualifiers?$/i.test(String(name ?? "").trim());
}
function isUnnamedOpponent(name: unknown) {
  const value = String(name ?? "").trim();
  return !value || value.toUpperCase() === "TBA" || isQualifierOpponent(value);
}
function isAsbClassic2027(match: { tournament:string; tournamentStart:string|null }) {
  const name = match.tournament.toLowerCase();
  const year = isoTimestamp(match.tournamentStart)?.slice(0,4) ?? "";
  return (/\basb classic\b/.test(name) || /\bauckland\b/.test(name)) && (year === "2027" || year === "");
}
function withIsoTournamentDates(match: NextMatchCandidate): NextMatchCandidate {
  return {
    ...match,
    matchDate: match.matchDate ? (isoTimestamp(match.matchDate)?.slice(0,10) ?? match.matchDate) : null,
    matchStart: match.matchStart ? isoTimestamp(match.matchStart) : null,
    tournamentStart: isoTimestamp(match.tournamentStart),
    tournamentEnd: isoTimestamp(match.tournamentEnd),
  };
}
function seedAsbClassic2027Opener(match: NextMatchCandidate): NextMatchCandidate {
  const normalized = withIsoTournamentDates(match);
  if (!isAsbClassic2027(normalized) || !isOpenerRound(normalized.roundName)) return normalized;
  const drawPublished = Date.now() >= Date.parse("2027-01-02T00:00:00.000Z");
  const opponent = isQualifierOpponent(normalized.opponent)
    ? "Qualifier"
    : (!normalized.opponent || normalized.opponent.toUpperCase() === "TBA") && drawPublished
      ? "Qualifier"
      : (normalized.opponent || "TBA");
  const roundName = (!normalized.roundName || normalized.roundName.toUpperCase() === "TBA") && drawPublished
    ? "R32"
    : (normalized.roundName || "TBA");
  if (normalized.matchStart) {
    return { ...normalized, roundName, opponent };
  }
  return {
    ...normalized,
    roundName,
    opponent,
    matchDate: normalized.matchDate || "2027-01-05",
    matchStart: ASB_CLASSIC_2027_OPENING_ISO,
    surface: normalized.surface || "Hard",
    venue: normalized.venue || "Auckland",
  };
}
function exactMatchStart(m: Row) {
  for(const v of [m.MatchTimeStamp,m.matchTimeStamp,m.scheduledTime,m.scheduled_time]){
    const s=text(v);
    if(s && /T\d{2}:\d{2}/.test(s) && !Number.isNaN(Date.parse(s)))return s;
  }
  return "";
}
function knownMatchDate(m: Row, exactStart: string | null = "") {
  for(const v of [m.matchDate,m.match_date,m.date]){
    const d=dateOnly(v); if(d)return d;
  }
  if(exactStart)return dateOnly(exactStart);
  for(const v of [m.MatchTimeStamp,m.matchTimeStamp,m.scheduledTime,m.scheduled_time]){
    const d=dateOnly(v); if(d)return d;
  }
  return "";
}
function stableEventId(m: Row, category: string) {
  const key=[category,text(m.tourn_nbr),text(m.tourn_year),text(m.round_name),text(m.player_1),text(m.player_2),text(m.player_3),text(m.player_4),text(m.scores)].join("|");
  let h=2166136261;
  for(let i=0;i<key.length;i++) h=Math.imul(h^key.charCodeAt(i),16777619);
  return Math.abs(h>>>0);
}
function tournament(m: Row): Row { return m.tournament && typeof m.tournament === "object" ? m.tournament as Row : {}; }
function matchStart(m: Row) { return exactMatchStart(m); }
function seasonYear(m: Row) {
  const t=tournament(m);
  return num(m.tourn_year) ?? num(m.year) ?? num(t.year) ?? (() => {
    const d=knownMatchDate(m); return d ? Number(d.slice(0,4)) : null;
  })();
}
function tournamentName(m: Row) { const t=tournament(m); return text(m.TournamentName)||text(m.tournamentName)||text(t.name)||text(t.title)||"Unknown tournament"; }
function completed(m: Row) {
  const reasonCode = text(m.reason_code).trim().toUpperCase();
  const resultText = [m.status,m.reason,m.reason_text,m.result,m.result_status,m.scores]
    .map(text).join(" ").toLowerCase();
  const explicitAdministrativeResult =
    /walk[\s-]?over|\bw\s*\/?\s*o\b|retir(?:e|ed|ement)|default(?:ed)?|disqualif(?:ied|ication)/i.test(resultText) ||
    ["R", "WO", "W/O", "WALKOVER"].includes(reasonCode) ||
    (reasonCode === "D" && text(m.status).toLowerCase() === "completed");
  return (text(m.scores).trim() !== "" || explicitAdministrativeResult) &&
    num(m.winner)!==null && text(m.player_2)!=="BYE";
}
function won(m: Row): boolean|null { const w=num(m.winner); if(w===null)return null; if(w===1)return text(m.player_1)===String(EALA_ID); if(w===2)return text(m.player_2)===String(EALA_ID); return null; }
function opponent(m: Row) {
  const o=m.opponent;
  if(o&&typeof o==="object") return text((o as Row).fullName)||text((o as Row).name)||"Opponent";
  const t1=text(m.team_name_1),t2=text(m.team_name_2);
  if(/\bEALA\b/i.test(t1) && t2)return t2;
  if(/\bEALA\b/i.test(t2) && t1)return t1;
  return text(m.player_1)===String(EALA_ID)?t2||"Opponent":t1||"Opponent";
}
function opponentId(m: Row) {  const o=m.opponent;  if(o&&typeof o==="object"){ const id=num((o as Row).id); if(id!==null)return String(id); }  return "";}function normalizeName(value: unknown) {
  return text(value).toUpperCase().replace(/[^A-Z0-9]+/g," ").replace(/\s+/g," ").trim();
}
function candidateOpponentName(m: Row) {
  const direct = opponent(m);
  return direct && direct !== "Opponent" ? direct : "";
}
function feedOpponentLastName(m: Row) {
  const aId=stringValue(m.PlayerIDA),bId=stringValue(m.PlayerIDB);
  const aLast=text(m.PlayerNameLastA),bLast=text(m.PlayerNameLastB);
  const ealaIsA=aId===String(EALA_ID)||/\bEALA\b/i.test(aLast);
  return ealaIsA ? bLast : aLast;
}
function nameMatches(candidate: string, feedLast: string) {
  const c=normalizeName(candidate),f=normalizeName(feedLast);
  if(!c||!f)return false;
  return c.split(" ").includes(f) || f.split(" ").includes(c);
}

const ASIAN_GAMES_BASE = "https://back.results.asiangames2026.org/s/AG2026/en/TEN";
const ASIAN_GAMES_EVENT = "W.SINGLES-----------";

type NextMatchCandidate = {
  source: string;
  tournament: string;
  roundName: string;
  opponent: string;
  matchDate: string | null;
  matchStart: string | null;
  confidence: "match" | "event";
  tournamentStart: string | null;
  tournamentEnd: string | null;
  surface: string | null;
  venue: string | null;
  sourceEventId: number | null;
  rawJson: Record<string, unknown>;
};

function candidateStart(candidate: NextMatchCandidate): number {
  for(const value of [candidate.matchStart,candidate.matchDate,candidate.tournamentStart]){
    if(value&&Number.isFinite(Date.parse(value)))return Date.parse(value);
  }
  return Number.MAX_SAFE_INTEGER;
}

function candidateEnd(candidate: NextMatchCandidate): number {
  for(const value of [candidate.tournamentEnd,candidate.matchStart,candidate.tournamentStart]){
    if(value&&Number.isFinite(Date.parse(value)))return Date.parse(value);
  }
  return Number.MAX_SAFE_INTEGER;
}

function candidateIsRelevant(candidate: NextMatchCandidate,now=Date.now()): boolean {
  // A specific fixture expires based on its own scheduled time, not the end
  // date of the tournament. Tournament windows are only valid for event-only
  // placeholders where no opponent or match time has been confirmed.
  const specificTime = candidate.matchStart || candidate.matchDate;
  if (specificTime) {
    const at = candidate.matchStart ? Date.parse(candidate.matchStart) : inclusiveDateEnd(specificTime);
    return Number.isFinite(at) && at >= now - 6 * 60 * 60 * 1000;
  }
  const eventEnd = candidate.tournamentEnd ? Date.parse(candidate.tournamentEnd)
    : candidate.tournamentStart ? Date.parse(candidate.tournamentStart) : NaN;
  return !Number.isFinite(eventEnd) || eventEnd >= now - 6 * 60 * 60 * 1000;
}

function selectNextMatchCandidate(candidates: NextMatchCandidate[],now=Date.now()): NextMatchCandidate|null {
  return candidates
    .filter(candidate=>candidateIsRelevant(candidate,now))
    .sort((a,b)=>{
      const byDate=candidateStart(a)-candidateStart(b);
      if(byDate!==0)return byDate;
      if(a.confidence==="match"&&b.confidence!=="match")return -1;
      if(a.confidence!=="match"&&b.confidence==="match")return 1;
      return 0;
    })[0]??null;
}

async function getBornanJson(url:string) {
  const r=await fetch(url,{
    headers:{Accept:"application/json","User-Agent":"DidAlexWin/1.0"},
    signal:AbortSignal.timeout(15000)
  });
  if(!r.ok)throw new Error("Bornan API returned "+r.status);

  const body=await r.text();
  try{return JSON.parse(body);}catch{}

  // Bornan sometimes returns compressed bytes encoded as a Latin-1-style
  // JavaScript string. Reconstruct the original byte values before inflating.
  const encodedBytes=Uint8Array.from(Array.from(body,ch=>ch.charCodeAt(0)&255));

  for(const format of ["deflate","gzip","deflate-raw"] as const){
    try{
      const stream=new Blob([encodedBytes]).stream().pipeThrough(new DecompressionStream(format));
      const decoded=await new Response(stream).text();
      return JSON.parse(decoded);
    }catch{}
  }

  // Keep a raw-byte fallback for deployments where the response is actually binary.
  const rawBytes=new Uint8Array(await new Response(body).arrayBuffer());
  for(const format of ["deflate","gzip","deflate-raw"] as const){
    try{
      const stream=new Blob([rawBytes]).stream().pipeThrough(new DecompressionStream(format));
      const decoded=await new Response(stream).text();
      return JSON.parse(decoded);
    }catch{}
  }

  throw new Error("Bornan response could not be decoded");
}

function asianContainsEala(value:unknown):boolean {
  if(typeof value==="string")return /\bEALA\b/i.test(value);
  if(Array.isArray(value))return value.some(asianContainsEala);
  if(value&&typeof value==="object")return Object.values(value as Row).some(asianContainsEala);
  return false;
}

function asianText(value:unknown):string {
  if(typeof value==="string"&&value.trim())return value.trim();
  return "";
}

function asianSideName(side:unknown):string {
  if(!side)return "";
  if(typeof side==="string")return side.trim();
  if(Array.isArray(side)){
    for(const item of side){
      const name=asianSideName(item);
      if(name&&!/\bEALA\b/i.test(name))return name;
    }
    return "";
  }
  if(typeof side==="object"){
    const o=side as Row;
    for(const key of ["Name","PTDisplayLine","PlayerDisplayLine","fullName","name","Desc","DescA","DescS"]){
      const value=asianText(o[key]);
      if(value&&!/\bEALA\b/i.test(value))return value;
    }
    const player=o.Player;
    if(player&&typeof player==="object"){
      const p=player as Row;
      const name=[asianText(p.FirstName),asianText(p.SurName)].filter(Boolean).join(" ");
      if(name&&!/\bEALA\b/i.test(name))return name;
    }
    for(const value of Object.values(o)){
      const name=asianSideName(value);
      if(name&&!/\bEALA\b/i.test(name))return name;
    }
  }
  return "";
}

function asianRowKey(row:Row):string {
  const info=row.Info&&typeof row.Info==="object"?row.Info as Row:{};
  for(const v of [row.Key,info.Key,row.MatchKey,info.MatchKey]){
    const key=asianText(v);
    if(key)return key;
  }
  return "";
}

function asianPreviousMatchKey(key:string):string {
  const parts=key.split(".");
  if(parts.length<3)return "";
  const previous:Record<string,string>={
    "8FNL":"16FNL",
    "QFNL":"8FNL",
    "SFNL":"QFNL",
    "FNL":"SFNL"
  };
  const round=parts[parts.length-2]||"";
  const previousRound=previous[round];
  if(!previousRound)return "";
  parts[parts.length-2]=previousRound;
  return parts.join(".");
}

function asianResultMatch(value:unknown):Row|null {
  if(Array.isArray(value)){
    for(const item of value){
      const found=asianResultMatch(item);
      if(found)return found;
    }
    return null;
  }
  if(!value||typeof value!=="object")return null;
  const o=value as Row;
  if(
    ("Home" in o||"Away" in o||"home" in o||"away" in o) &&
    (asianContainsEala(o.Home??o.home)||asianContainsEala(o.Away??o.away))
  ){
    return {
      ...o,
      Home:o.Home??o.home,
      Away:o.Away??o.away
    };
  }
  const competitors=o.Competitors ?? o.competitors;
  if(Array.isArray(competitors)&&competitors.some(asianContainsEala)){
    return {
      ...o,
      Home:competitors[0],
      Away:competitors[1]
    };
  }
  for(const item of Object.values(o)){
    const found=asianResultMatch(item);
    if(found)return found;
  }
  return null;
}

function asianRoundName(value:Row):string {
  const info=value.Info&&typeof value.Info==="object"?value.Info as Row:{};
  const bornanRounds:Record<string,string>={
    "64FNL":"R128",
    "32FNL":"R64",
    "16FNL":"R32",
    "8FNL":"R16",
    "4FNL":"Q",
    "QFNL":"Q",
    "2FNL":"S",
    "SFNL":"S",
    "FNL":"F"
  };
  for(const v of [
    info.Phase,
    info.PhaseDesc,
    value.Phase,
    value.PhaseDesc,
    value.Round,
    value.RoundDesc
  ]){
    const raw=asianText(v);
    if(!raw)continue;
    const normalized=raw.toUpperCase();
    const standard=normalized.match(/\b(R128|R64|R32|R16|Q|S|F)\b/)?.[1];
    if(standard)return standard;
    const bornan=normalized.match(/\b(64FNL|32FNL|16FNL|8FNL|QFNL|4FNL|SFNL|2FNL|FNL)\b/)?.[1];
    if(bornan)return bornanRounds[bornan];
    return raw;
  }
  return "TBA";
}

function asianMatchTimestamp(match:Row):string {
  const info=match.Info&&typeof match.Info==="object"?match.Info as Row:{};
  for(const v of [info.DateTimeRaw,info.MatchTimeStamp,match.DateTimeRaw,match.MatchTimeStamp,info.StartTime,match.StartTime]){
    const s=asianText(v);
    if(s&&!Number.isNaN(Date.parse(s)))return s;
  }
  return "";
}

function asianMatchCompleted(match:Row):boolean {
  const info=match.Info&&typeof match.Info==="object"?match.Info as Row:{};
  if(info.Last===true||match.Last===true)return true;
  const status=(asianText(info.Status)||asianText(info.StatusDesc)||asianText(match.Status)||asianText(match.StatusDesc)).toUpperCase();
  return status==="OFFICIAL"||status==="UNOFFICIAL"||status==="FINISHED"||status.includes("FINISH")||status.includes("COMPLETED");
}

function asianScoreText(value:unknown):string {
  if(typeof value==="string"){
    const normalized=value.replace(/[–—]/g,"-").replace(/\s+/g," ").trim();
    const pairs=normalized.match(/\d+\s*-\s*\d+(?:\(\d+\))?/g);
    if(pairs&&pairs.length>=2)return pairs.join(" ");
    return "";
  }
  if(Array.isArray(value)){
    const pairs=value.map(item=>{
      if(Array.isArray(item)&&item.length>=2&&item.every(v=>Number.isFinite(Number(v))))return Number(item[0])+"-"+Number(item[1]);
      if(item&&typeof item==="object"){
        const o=item as Row;
        const a=o.Home??o.home??o.A??o.a??o.ScoreA??o.scoreA;
        const b=o.Away??o.away??o.B??o.b??o.ScoreB??o.scoreB;
        if(a!==undefined&&b!==undefined&&Number.isFinite(Number(a))&&Number.isFinite(Number(b)))return Number(a)+"-"+Number(b);
      }
      return "";
    }).filter(Boolean);
    if(pairs.length>=2)return pairs.join(" ");
  }
  if(value&&typeof value==="object"){
    const o=value as Row;
    for(const key of ["ResDetail","ResultDetail","resDetail","resultDetail","Score","Scores","SetScores","score","scores","ResultText","ScoreText","result"]){
      const parsed=asianScoreText(o[key]);
      if(parsed)return parsed;
    }
    const periods=o.Periods??o.periods;
    if(Array.isArray(periods)){
      const pairs=periods.map(period=>{
        if(!period||typeof period!=="object")return "";
        const p=period as Row;
        const a=p.ResHome??p.resHome??p.Home??p.home;
        const b=p.ResAway??p.resAway??p.Away??p.away;
        return a!==undefined&&b!==undefined&&Number.isFinite(Number(a))&&Number.isFinite(Number(b))
          ? Number(a)+"-"+Number(b)
          : "";
      }).filter(Boolean);
      if(pairs.length>=2)return pairs.join(" ");
    }
  }
  return "";
}

function asianFindScore(value:unknown):string {
  if(value&&typeof value==="object"){
    const o=value as Row;
    for(const key of ["ResDetail","ResultDetail","resDetail","resultDetail","Score","Scores","SetScores","score","scores","ResultText","ScoreText","result"]){
      const direct=asianScoreText(o[key]);
      if(direct)return direct;
    }
  }
  const direct=asianScoreText(value);
  if(direct)return direct;
  if(Array.isArray(value)){
    for(const item of value){
      const found=asianFindScore(item);
      if(found)return found;
    }
    return "";
  }
  if(value&&typeof value==="object"){
    const o=value as Row;
    for(const item of Object.values(o)){
      const found=asianFindScore(item);
      if(found)return found;
    }
  }
  return "";
}

function asianScoreWinner(score:string,ealaIsHome:boolean):boolean|null {
  const sets=score.match(/\d+\s*-\s*\d+(?:\(\d+\))?/g)?.map(pair=>{
    const [a,b]=pair.split("-").map(v=>Number(v.replace(/\(.*/, "")));
    return [a,b];
  })??[];
  const valid=sets.filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b));
  if(valid.length<2)return null;
  const homeSets=valid.filter(([a,b])=>a>b).length;
  const awaySets=valid.filter(([a,b])=>b>a).length;
  if(homeSets===awaySets)return null;
  const homeWon=homeSets>awaySets;
  return ealaIsHome?homeWon:!homeWon;
}

function asianExplicitWinner(value:unknown,ealaIsHome:boolean):boolean|null {
  if(!value||typeof value!=="object")return null;
  const o=value as Row;
  for(const key of ["Winner","winner","WinnerSide","winnerSide","WinnerCompetitor","winnerCompetitor"]){
    const v=o[key];
    if(typeof v==="number" && (v===1||v===2))return ealaIsHome?v===1:v===2;
    if(typeof v==="string"){
      const s=v.trim().toUpperCase();
      if(s==="HOME"||s==="1")return ealaIsHome;
      if(s==="AWAY"||s==="2")return !ealaIsHome;
      if(/\bEALA\b/i.test(v))return true;
    }
  }
  for(const key of ["ResDetail","Result","Results","MatchResult","ResultDetail"]){
    const found=asianExplicitWinner(o[key],ealaIsHome);
    if(found!==null)return found;
  }
  return null;
}

async function upsertAsianCompletedResult(match:Row, scheduleRows:Row[], resultPayload:unknown, sourceKey="") {
  const info=match.Info&&typeof match.Info==="object"?match.Info as Row:{};
  const key=sourceKey||asianRowKey(match);
  if(!key)return false;
  const scheduledRow=scheduleRows.find(row=>asianRowKey(row)===key)||null;
  const ealaIsHome=asianContainsEala(match.Home ?? scheduledRow?.Home);
  const opponent=asianSideName(ealaIsHome?(match.Away ?? scheduledRow?.Away):(match.Home ?? scheduledRow?.Home))||"Opponent";
  const matchStart=scheduledRow?asianMatchTimestamp(scheduledRow):asianMatchTimestamp(match);
  const score=asianFindScore(resultPayload)||asianFindScore(match);
  const ealaWon=asianScoreWinner(score,ealaIsHome)??asianExplicitWinner(resultPayload,ealaIsHome)??asianExplicitWinner(match,ealaIsHome);
  if(ealaWon===null)return false;

  // Asian Games source keys are the stable identity. Use a synthetic negative
  // event id so these rows cannot collide with WTA's positive event ids.
  const eventId=-stableEventId({tourn_nbr:key}, "asian-singles");
  const round=scheduledRow ? asianRoundName(scheduledRow) : asianRoundName(match);
  const winner=ealaWon?(ealaIsHome?1:2):(ealaIsHome?2:1);
  const rawJson={
    source:"Bornan official Aichi-Nagoya 2026 results",
    source_match_key:key,
    TournamentName:"Asian Games 2026",
    MatchTimeStamp:matchStart||null,
    matchDate:matchStart?dateOnly(matchStart):null,
    round_name:round,
    player_1:ealaIsHome?String(EALA_ID):opponent,
    player_2:ealaIsHome?opponent:String(EALA_ID),
    winner,
    scores:score,
    status:"completed",
    home_players:ealaIsHome?String(EALA_ID):opponent,
    away_players:ealaIsHome?opponent:String(EALA_ID),
    asian_result_payload:resultPayload
  };

  await q(
    "insert into public.eala_matches(event_id,player_id,match_date,match_start,status,category,tournament_name,round_name,winner_side,eala_side,eala_won,home_players,away_players,set_scores,custom_id,raw_json,updated_at) values($1,$2,$3,$4,'completed','singles','Asian Games 2026',$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11::jsonb,$12,$13::jsonb,now()) on conflict(event_id) do update set match_date=excluded.match_date,match_start=excluded.match_start,status=excluded.status,tournament_name=excluded.tournament_name,round_name=excluded.round_name,winner_side=excluded.winner_side,eala_side=excluded.eala_side,eala_won=excluded.eala_won,home_players=excluded.home_players,away_players=excluded.away_players,set_scores=excluded.set_scores,custom_id=excluded.custom_id,raw_json=excluded.raw_json,updated_at=now()",
    [
      eventId,
      EALA_ID,
      matchStart?dateOnly(matchStart):null,
      matchStart||null,
      round,
      winner===1?"home":"away",
      ealaIsHome?"home":"away",
      ealaWon,
      JSON.stringify(ealaIsHome?String(EALA_ID):opponent),
      JSON.stringify(ealaIsHome?opponent:String(EALA_ID)),
      JSON.stringify(score.split(" ").filter(Boolean)),
      key,
      JSON.stringify(rawJson)
    ]
  );
  return true;
}

function collectAsianBracketMatches(value:unknown,out:Row[]=[],seen=new Set<string>()):Row[]{
  if(Array.isArray(value)){for(const item of value)collectAsianBracketMatches(item,out,seen);return out;}
  if(!value||typeof value!=="object")return out;
  const o=value as Row;
  if(("Home" in o||"Away" in o)&&(asianContainsEala(o.Home)||asianContainsEala(o.Away)||asianContainsEala(o.Competitors))){
    const info=o.Info&&typeof o.Info==="object"?o.Info as Row:{};
    const key=asianText(info.Key)||asianText(o.Key);
    if(!key||!seen.has(key)){if(key)seen.add(key);out.push(o);}
  }
  for(const item of Object.values(o))collectAsianBracketMatches(item,out,seen);
  return out;
}

function asianScheduleRows(payload:unknown):Row[]{
  const out:Row[]=[];
  const walk=(value:unknown)=>{
    if(Array.isArray(value)){
      for(const item of value)walk(item);
      return;
    }
    if(!value||typeof value!=="object")return;
    const o=value as Row;
    if("DateTimeRaw" in o||"MatchTimeStamp" in o)out.push(o);
    for(const item of Object.values(o))walk(item);
  };
  walk(payload);
  return out;
}

function asianEventWindow(rows:Row[]){
  const timestamps=rows
    .map(row=>asianText(row.DateTimeRaw)||asianText(row.MatchTimeStamp))
    .filter(value=>value&&Number.isFinite(Date.parse(value)))
    .map(value=>Date.parse(value));
  const futureOrCurrent=rows
    .filter(row=>{
      const value=asianText(row.DateTimeRaw)||asianText(row.MatchTimeStamp);
      return value&&Number.isFinite(Date.parse(value))&&Date.parse(value)>=Date.now()-6*60*60*1000;
    })
    .sort((a,b)=>Date.parse(asianText(a.DateTimeRaw)||asianText(a.MatchTimeStamp))-Date.parse(asianText(b.DateTimeRaw)||asianText(b.MatchTimeStamp)));
  const start=timestamps.length?new Date(Math.min(...timestamps)).toISOString():null;
  const end=timestamps.length?new Date(Math.max(...timestamps)).toISOString():null;
  const nextSlot=futureOrCurrent[0]??null;
  return {start,end,nextSlot,nextSlotAt:nextSlot?(asianText(nextSlot.DateTimeRaw)||asianText(nextSlot.MatchTimeStamp)):null};
}

function asianDateOffset(offset:number):string {
  return new Date(Date.now()+offset*24*60*60*1000).toISOString().slice(0,10);
}

async function asianDailyScheduleRows():Promise<Row[]> {
  const offsets=[-2,-1,0,1,2];
  const payloads=await Promise.all(offsets.map(async offset=>{
    try {
      return await getBornanJson(ASIAN_GAMES_BASE+"/schedule/daily/"+asianDateOffset(offset));
    } catch(error) {
      console.error("Asian Games daily schedule lookup failed:",asianDateOffset(offset),error);
      return null;
    }
  }));
  const rows:Row[]=[];
  for(const payload of payloads)rows.push(...asianScheduleRows(payload));
  return rows;
}

function asianEntryIsEala(entry:Row):boolean {
  const name=asianText(entry.Name);
  const first=asianText(entry.FirstName);
  const last=asianText(entry.SurName);
  return /\bEALA\b/i.test(name)||/\bEALA\b/i.test([first,last].filter(Boolean).join(" "));
}

async function syncAsianGamesCandidate():Promise<NextMatchCandidate|null>{
  try{
    const existingRows=await q("select raw_json from public.eala_next_match where player_id=$1 limit 1",[EALA_ID]);
    const existingRaw=existingRows[0]?.raw_json&&typeof existingRows[0].raw_json==="object"?existingRows[0].raw_json as Row:{};
    const existingSourceKey=asianText(existingRaw.match_key);
    const entries=await getBornanJson(ASIAN_GAMES_BASE+"/entries/event/"+ASIAN_GAMES_EVENT);
    if(!asianContainsEala(entries))return null;

    const schedulePayload=await getBornanJson(ASIAN_GAMES_BASE+"/schedule/event/"+ASIAN_GAMES_EVENT);
    const scheduleRows=asianScheduleRows(schedulePayload);
    const dailyRows=await asianDailyScheduleRows();
    const allScheduleRows=[...scheduleRows,...dailyRows];
    const window=asianEventWindow(allScheduleRows);
    const venue=window.nextSlot
      ? asianText(window.nextSlot.VenueDesc)||
        (window.nextSlot.Venue&&typeof window.nextSlot.Venue==="object"?asianText((window.nextSlot.Venue as Row).Desc):"")
      : "";
    let latestCompleted:Row|null=null;

    try{
      const bracketPayload=await getBornanJson(ASIAN_GAMES_BASE+"/brackets/"+ASIAN_GAMES_EVENT);
      const allEalaBracketMatches=collectAsianBracketMatches(bracketPayload);
      const bracketMatches=allEalaBracketMatches
        .filter(match=>!asianMatchCompleted(match))
        .map(match=>{
          const info=match.Info&&typeof match.Info==="object"?match.Info as Row:{};
          const ealaHome=asianContainsEala(match.Home);
          const opponentName=asianSideName(ealaHome?match.Away:match.Home);
          const start=asianMatchTimestamp(match);
          return {
            key:asianText(info.Key)||asianText(match.Key),
            opponent:opponentName||"TBA",
            start,
            round:asianRoundName(match),
            venue:asianText(info.VenueDesc)||asianText(match.VenueDesc)||venue||null
          };
        })
        .filter(item=>!item.start||Date.parse(item.start)>=Date.now()-6*60*60*1000)
        .sort((a,b)=>(a.start?Date.parse(a.start):Number.MAX_SAFE_INTEGER)-(b.start?Date.parse(b.start):Number.MAX_SAFE_INTEGER));

      const scheduledEalaMatches=allScheduleRows
        .filter(row=>{
          const key=asianRowKey(row);
          return key.startsWith(ASIAN_GAMES_EVENT+".")&&asianContainsEala(row)&&!asianMatchCompleted(row);
        })
        .map(row=>{
          const info=row.Info&&typeof row.Info==="object"?row.Info as Row:{};
          const ealaHome=asianContainsEala(row.Home);
          const opponentName=asianSideName(ealaHome?row.Away:row.Home);
          return {
            key:asianRowKey(row),
            opponent:opponentName||"TBA",
            start:asianMatchTimestamp(row),
            round:asianRoundName(row),
            venue:asianText(info.VenueDesc)||asianText(row.VenueDesc)||venue||null
          };
        })
        .filter(item=>item.key&&(!item.start||Date.parse(item.start)>=Date.now()-6*60*60*1000))
        .sort((a,b)=>(a.start?Date.parse(a.start):Number.MAX_SAFE_INTEGER)-(b.start?Date.parse(b.start):Number.MAX_SAFE_INTEGER));

      const resolvedBracketMatches=bracketMatches.length?bracketMatches:scheduledEalaMatches;

      const completedEalaMatches=allEalaBracketMatches
        .filter(match=>asianMatchCompleted(match))
        .sort((a,b)=>asianMatchTimestamp(b)?Date.parse(asianMatchTimestamp(b))-Date.parse(asianMatchTimestamp(a)):0);
      const completedScheduleMatches=allScheduleRows
        .filter(row=>{
          const key=asianRowKey(row);
          return key.startsWith(ASIAN_GAMES_EVENT+".")&&asianContainsEala(row)&&asianMatchCompleted(row);
        })
        .sort((a,b)=>{
          const at=asianMatchTimestamp(a),bt=asianMatchTimestamp(b);
          return (bt?Date.parse(bt):0)-(at?Date.parse(at):0);
        });
      latestCompleted=completedEalaMatches[0]||completedScheduleMatches[0]||null;

      // Query Bornan's result endpoint for the previous match immediately.
      // Do not depend on the bracket status changing to "completed".
      const resultKeys=new Set<string>();

      // Prefer exact Eala schedule records that have already started. This
      // avoids assuming Bornan's bracket round-code sequence when a match has
      // finished but the bracket status has not yet been updated.
      const nowMs=Date.now();
      for(const row of allScheduleRows){
        const key=asianRowKey(row);
        if(!key.startsWith(ASIAN_GAMES_EVENT+".")||!asianContainsEala(row))continue;
        const start=asianMatchTimestamp(row);
        if(key && start && Date.parse(start)<=nowMs+30*60*1000)resultKeys.add(key);
      }

      // Bornan's bracket state can lag the actual result. Probe the known
      // women's-singles round keys directly as well, so a completed match is
      // not dependent on the bracket endpoint changing state first.
      const directRoundKeys=["8FNL","QFNL","SFNL","FNL"];
      for(const round of directRoundKeys){
        resultKeys.add(ASIAN_GAMES_EVENT+"."+round+".000100--");
      }

      // Keep the previous-key lookup as a secondary source for feeds where
      // the daily schedule does not yet expose the completed unit.
      for(const seed of [resolvedBracketMatches[0]?.key,existingSourceKey]){
        if(seed){
          const previousKey=asianPreviousMatchKey(seed);
          if(previousKey)resultKeys.add(previousKey);
        }
      }
      if(latestCompleted){
        const completedKey=asianRowKey(latestCompleted);
        if(completedKey)resultKeys.add(completedKey);
      }

      const resultDiagnostics:Array<Record<string,unknown>>=[];
      for(const resultKey of resultKeys){
        try{
          const resultPayload=await getBornanJson(ASIAN_GAMES_BASE+"/results/"+resultKey);
          const resultMatch=asianResultMatch(resultPayload);
          const scheduleMatch=allScheduleRows.find(row=>asianRowKey(row)===resultKey)||null;
          const resolvedMatch=scheduleMatch||resultMatch;
          let saved=false;
          if(resolvedMatch){
            saved=await upsertAsianCompletedResult(resolvedMatch, allScheduleRows, resultPayload, resultKey);
            if(saved)latestCompleted=resolvedMatch;
          }
          resultDiagnostics.push({
            key:resultKey,
            resultMatch:Boolean(resultMatch),
            scheduleMatch:Boolean(scheduleMatch),
            parsedScore:asianFindScore(resultPayload),
            saved
          });
        }catch(error){
          resultDiagnostics.push({key:resultKey,error:String(error)});
          console.error("Asian Games completed-result lookup failed:",resultKey,error);
        }
      }
      if(resultDiagnostics.length)console.log("Asian Games result scan",JSON.stringify(resultDiagnostics));

      if(resolvedBracketMatches.length){
        const next=resolvedBracketMatches[0];
        const fullWindow=asianEventWindow(allScheduleRows);
        const scheduledRow=next.key
          ? allScheduleRows.find(row=>asianRowKey(row)===next.key)||null
          : null;
        const exactStart=scheduledRow ? asianMatchTimestamp(scheduledRow) : next.start;
        const exactRound=scheduledRow ? asianRoundName(scheduledRow) : next.round;
        const exactVenue=scheduledRow
          ? asianText(scheduledRow.VenueDesc)||
            (scheduledRow.Venue&&typeof scheduledRow.Venue==="object"?asianText((scheduledRow.Venue as Row).Desc):"")||
            next.venue||null
          : next.venue;
        return {
          source:"bornan:asian-games",
          tournament:"Asian Games 2026",
          roundName:exactRound,
          opponent:next.opponent,
          matchDate:exactStart?dateOnly(exactStart)||null:null,
          matchStart:exactStart||null,
          confidence:"match",
          tournamentStart:fullWindow.start||window.start,
          tournamentEnd:fullWindow.end||window.end,
          surface:null,
          venue:exactVenue,
          sourceEventId:null,
          rawJson:{
            source:"Bornan official Aichi-Nagoya 2026 results",
            event:ASIAN_GAMES_EVENT,
            bracket_resolved:true,
            schedule_joined:Boolean(scheduledRow),
            match_key:next.key||null,
            schedule_window:{start:window.start,end:window.end}
          }
        };
      }
    }catch(error){
      console.error("Asian Games bracket lookup failed:",error);
    }

    // If Eala has already completed a match in this event but Bornan exposes
    // no future Eala match, the Asian Games leg is over for her. Do not leave a
    // stale event-only TBA record in eala_next_match.
    if(latestCompleted)return null;

    // The source confirms that Eala is entered and the event is scheduled.
    // No opponent or exact match date is invented until the live competition feed exposes it.
    return {
      source:"bornan:asian-games",
      tournament:"Asian Games 2026",
      roundName:"TBA",
      opponent:"TBA",
      matchDate:null,
      matchStart:null,
      confidence:"event",
      tournamentStart:window.start,
      tournamentEnd:window.end,
      surface:null,
      venue:venue||null,
      sourceEventId:null,
      rawJson:{source:"Bornan official Aichi-Nagoya 2026 results",event:ASIAN_GAMES_EVENT,bracket_resolved:false,schedule_derived:true,next_scheduled_slot:window.nextSlotAt}
    };
  }catch(error){
    console.error("Asian Games candidate lookup failed:",error);
    return null;
  }
}


async function getJson(url:string){ const r=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(15000)}); if(!r.ok)throw new Error("WTA API returned "+r.status); return r.json(); }
async function getRanking(type:string,metric:string){
  for(let page=0;page<10;page++){
    const payload=await getJson(WTA+"/players/ranked?type="+type+"&metric="+metric+"&page="+page+"&pageSize=100");
    const rows=records(payload);
    const row=rows.find(r=>r.player&&typeof r.player==="object"&&String((r.player as Row).id)===String(EALA_ID));
    const ranking=num(row?.ranking);
    if(ranking!==null)return {ranking,row};
    if(rows.length<100)break;
  }
  return {ranking:null,row:null};
}
function stringValue(v: unknown) {
  return v === null || v === undefined ? "" : String(v);
}
function matchKey(m: Row, category: string) {
  const t=tournament(m), group=t.tournamentGroup && typeof t.tournamentGroup === "object" ? t.tournamentGroup as Row : {};
  const groupId=num(group.id) ?? num(t.id) ?? num(m.tournamentId);
  const year=num(t.year) ?? num(m.tourn_year);
  return [
    category,
    stringValue(groupId),
    stringValue(year),
    text(m.round_name),
    stringValue(m.player_1),
    stringValue(m.player_2),
    stringValue(m.player_3),
    stringValue(m.player_4)
  ].join("|");
}
function toMatch(m:Row,category:string,exactMatchStart?:string){
  const id=num(m.id)??num(m.eventId)??num(m.event_id)??num(m.matchId)??stableEventId(m,category);
  const t=tournament(m), p1=text(m.player_1), w=num(m.winner);
  const start=exactMatchStart||matchStart(m)||null;
  const matchDate=knownMatchDate(m,start);
  return {event_id:id,player_id:EALA_ID,match_date:matchDate||null,match_start:start,status:text(m.status)||(completed(m)?"completed":"scheduled"),category,
    tournament_name:tournamentName(m),tournament_slug:text(m.tournamentSlug)||text(t.slug)||null,tournament_id:num(t.id)??num(m.tournamentId),
    season_name:text(m.seasonName)||text(m.year)||null,season_id:num(m.seasonId)??num(t.seasonId),round_name:text(m.round_name)||null,round_number:num(m.round_number),
    surface:text(m.Surface)||text(m.surface)||null,winner_side:w===1?"home":w===2?"away":"unknown",
    eala_side:p1===String(EALA_ID)?"home":text(m.player_2)===String(EALA_ID)?"away":"unknown",eala_won:won(m),
    home_players:m.home_players??m.player_1,away_players:m.away_players??m.player_2,set_scores:m.scores??[],
    duration_seconds:num(m.durationSeconds)??num(m.duration_seconds),custom_id:text(m.customId)||null,raw_json:m};
}
async function upsertMatches(list:Row[],category:string,exactStarts:Map<string,string>){
  const rows=list.map(m=>toMatch(m,category,exactStarts.get(matchKey(m,category)))).filter((row)=>row && isOfficialMatchName(row.tournament_name)) as Row[];
  for(let offset=0;offset<rows.length;offset+=MATCH_BATCH_SIZE){
    const batch=rows.slice(offset,offset+MATCH_BATCH_SIZE);
    const payload=JSON.stringify(batch);
    await q(`insert into public.eala_matches(event_id,player_id,match_date,match_start,status,category,tournament_name,tournament_slug,tournament_id,season_name,season_id,round_name,round_number,surface,winner_side,eala_side,eala_won,home_players,away_players,set_scores,duration_seconds,custom_id,raw_json,updated_at)
      select event_id,player_id,match_date,match_start,status,category,tournament_name,tournament_slug,tournament_id,season_name,season_id,round_name,round_number,surface,winner_side,eala_side,eala_won,home_players,away_players,set_scores,duration_seconds,custom_id,raw_json,now()
      from jsonb_to_recordset($1::jsonb) as x(
        event_id bigint,player_id bigint,match_date date,match_start timestamptz,status text,category text,tournament_name text,tournament_slug text,tournament_id bigint,
        season_name text,season_id bigint,round_name text,round_number integer,surface text,winner_side text,eala_side text,eala_won boolean,
        home_players jsonb,away_players jsonb,set_scores jsonb,duration_seconds integer,custom_id text,raw_json jsonb
      )
      on conflict(event_id) do update set
        player_id=excluded.player_id,match_date=coalesce(excluded.match_date,public.eala_matches.match_date),match_start=coalesce(excluded.match_start,public.eala_matches.match_start),status=excluded.status,category=excluded.category,
        tournament_name=excluded.tournament_name,tournament_slug=excluded.tournament_slug,tournament_id=excluded.tournament_id,
        season_name=excluded.season_name,season_id=excluded.season_id,round_name=excluded.round_name,round_number=excluded.round_number,
        surface=excluded.surface,winner_side=excluded.winner_side,eala_side=excluded.eala_side,eala_won=excluded.eala_won,
        home_players=excluded.home_players,away_players=excluded.away_players,set_scores=excluded.set_scores,
        duration_seconds=excluded.duration_seconds,custom_id=excluded.custom_id,raw_json=excluded.raw_json,updated_at=now()
      where public.eala_matches.player_id is distinct from excluded.player_id
        or public.eala_matches.match_date is distinct from coalesce(excluded.match_date,public.eala_matches.match_date)
        or public.eala_matches.match_start is distinct from coalesce(excluded.match_start,public.eala_matches.match_start)
        or public.eala_matches.status is distinct from excluded.status
        or public.eala_matches.category is distinct from excluded.category
        or public.eala_matches.tournament_name is distinct from excluded.tournament_name
        or public.eala_matches.tournament_slug is distinct from excluded.tournament_slug
        or public.eala_matches.tournament_id is distinct from excluded.tournament_id
        or public.eala_matches.season_name is distinct from excluded.season_name
        or public.eala_matches.season_id is distinct from excluded.season_id
        or public.eala_matches.round_name is distinct from excluded.round_name
        or public.eala_matches.round_number is distinct from excluded.round_number
        or public.eala_matches.surface is distinct from excluded.surface
        or public.eala_matches.winner_side is distinct from excluded.winner_side
        or public.eala_matches.eala_side is distinct from excluded.eala_side
        or public.eala_matches.eala_won is distinct from excluded.eala_won
        or public.eala_matches.home_players is distinct from excluded.home_players
        or public.eala_matches.away_players is distinct from excluded.away_players
        or public.eala_matches.set_scores is distinct from excluded.set_scores
        or public.eala_matches.duration_seconds is distinct from excluded.duration_seconds
        or public.eala_matches.custom_id is distinct from excluded.custom_id`,[payload]);
  }
  return rows.length;
}

function wtaMatchRoundName(match: Row, roundByMatchId: Map<string,string> = new Map()) {
  const matchId = text(match.MatchID);
  const mapped = roundByMatchId.get(matchId);
  if (mapped) return mapped;

  const values = [
    match.RoundName,
    match.roundName,
    match.MatchRoundName,
    match.matchRoundName,
    match.TournamentRoundName,
    match.tournamentRoundName,
    match.RoundDesc,
    match.roundDesc,
    match.RoundID,
    match.roundID,
    match.Round,
    match.round
  ];
  for (const raw of values) {
    const value = text(raw).trim().toUpperCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
    if (!value) continue;
    if (/\b(QUARTER ?FINAL|QF)\b/.test(value)) return "Q";
    if (/\b(SEMI ?FINAL|SF)\b/.test(value)) return "S";
    if (/\bFINAL\b/.test(value) || value === "F") return "F";
    if (/\bROUND OF 16\b/.test(value) || value === "R16") return "R16";
    if (/\bROUND OF 32\b/.test(value) || value === "R32") return "R32";
    if (/\bROUND OF 64\b/.test(value) || value === "R64") return "R64";
    if (/\bROUND OF 128\b/.test(value) || value === "R128") return "R128";
  }

  const roundId = num(match.TournamentRoundID) ?? num(match.RoundID) ?? num(match.roundId);
  const drawSize = num(match.SinglesDrawSize) ?? num(match.DrawSize);
  if (roundId !== null && drawSize !== null) {
    return roundNameFromTournamentRoundId(roundId, drawSize) || "TBA";
  }
  return "TBA";
}

async function discoverWtaMatchFeedCandidate(tournament: Row): Promise<NextMatchCandidate|null> {
  const groupId = num(tournament.groupId);
  const year = num(tournament.year);
  if (groupId === null || year === null) return null;

  const payload = await dbHttpGetJson(WTA+"/tournaments/"+groupId+"/"+year+"/matches");
  const matches = records(payload, "matches");
  const now = Date.now();

  const candidates = matches.map(match => {
    const matchId = text(match.MatchID);
    const aIds = [match.PlayerIDA, match.PlayerIDA2].map(stringValue).filter(id => id && id !== "0");
    const bIds = [match.PlayerIDB, match.PlayerIDB2].map(stringValue).filter(id => id && id !== "0");
    const ealaOnA = aIds.includes(String(EALA_ID));
    const ealaOnB = bIds.includes(String(EALA_ID));
    if (!ealaOnA && !ealaOnB) return null;

    const drawType = text(match.DrawMatchType).toUpperCase();
    const isDoubles = drawType === "D" || drawType === "DOUBLES" ||
      matchId.toUpperCase().startsWith("LD") || aIds.length > 1 || bIds.length > 1;
    if (isDoubles) return null;

    const state = text(match.MatchState ?? match.status).trim().toUpperCase();
    if (["F", "C", "FINISHED", "COMPLETED", "CANCELLED", "CANCELED", "W/O", "WO"].includes(state)) return null;

    const timeValue = [
      match.MatchTimeStamp,
      match.matchTimeStamp,
      match.MatchStartTime,
      match.ScheduledTime,
      match.MatchDateTime,
      match.DateTimeRaw
    ].map(text).find(value => value && !Number.isNaN(Date.parse(value))) ?? "";
    const matchStart = timeValue && /T\d{2}:\d{2}/.test(timeValue) ? timeValue : null;
    const matchDate = dateOnly(timeValue || match.MatchDate || match.matchDate || match.Date || match.date) || null;
    if (matchDate && inclusiveDateEnd(matchDate) < now - 6 * 60 * 60 * 1000) return null;

    const opponentFirst = text(ealaOnA ? match.PlayerNameFirstB : match.PlayerNameFirstA);
    const opponentLast = text(ealaOnA ? match.PlayerNameLastB : match.PlayerNameLastA);
    const rawOpponent = [opponentFirst, opponentLast].filter(Boolean).join(" ").trim() ||
      text(ealaOnA ? match.PlayerNameB : match.PlayerNameA) || "TBA";
    const opponentName = isQualifierOpponent(rawOpponent) ? "Qualifier" : rawOpponent;

    return {
      source: "wta:match_feed",
      tournament: text(tournament.title) || "WTA tournament",
      roundName: wtaMatchRoundName(match),
      opponent: opponentName,
      matchDate,
      matchStart,
      confidence: opponentName !== "TBA" ? "match" : "event",
      tournamentStart: text(tournament.start) || null,
      tournamentEnd: text(tournament.end) || null,
      surface: text(tournament.surface) || null,
      venue: text(tournament.city) || null,
      sourceEventId: num(match.MatchID) ?? num(match.id) ?? null,
      rawJson: {
        source: "WTA tournament match feed",
        feed_match_id: matchId || null,
        match_state: state || null,
        match: match
      }
    } as NextMatchCandidate;
  }).filter((candidate): candidate is NextMatchCandidate => candidate !== null);

  return candidates.sort((a,b) => candidateStart(a)-candidateStart(b))[0] ?? null;
}

async function syncRecentWtaTournamentResults(): Promise<{singles:number,doubles:number}> {
  // The player match-history endpoint can lag behind live tournament results.
  // Reconcile finished matches from official WTA tournament match feeds for
  // recent/current tournaments before rebuilding the canonical ledger.
  try {
    const now = Date.now();
    const from = new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0,10);
    const to = new Date(now + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0,10);
    const payload = await getJson(WTA+"/tournaments/?page=0&pageSize=100&excludeLevels=ITF&from="+from+"&to="+to);
    const tournaments = records(payload)
      .map(item => {
        const group = item.tournamentGroup && typeof item.tournamentGroup === "object" ? item.tournamentGroup as Row : {};
        return {
          groupId: num(group.id) ?? num(item.id),
          year: num(item.year),
          start: text(item.startDate),
          end: text(item.endDate),
          title: text(item.title),
          surface: text(item.surface),
          city: text(item.city),
          level: text(item.level) || text(group.level)
        };
      })
      .filter(t => t.groupId !== null && t.year !== null && Number.isFinite(Date.parse(t.start)) &&
        Number.isFinite(Date.parse(t.end)) && Date.parse(t.end) >= now - 14 * 24 * 60 * 60 * 1000 &&
        Date.parse(t.start) <= now + 3 * 24 * 60 * 60 * 1000)
      .sort((a,b) => Date.parse(b.start)-Date.parse(a.start))
      .slice(0,10);
    const singles: Row[] = [];
    const doubles: Row[] = [];
    for (const t of tournaments) {
      try {
        const drawPayload = await dbHttpGetJson(WTA+"/tournaments/"+t.groupId+"/"+t.year+"/draw");
        const events = drawEvents(drawPayload);
        const roundByMatchId = new Map<string,string>();
        let hasEala = false;
        for (const event of events) {
          const code = text(event.EventTypeCode).toUpperCase();
          if (code !== "LS" && code !== "LD" && !/Women's Singles|Women's Doubles/i.test(text(event.DrawTypeTitle))) continue;
          const eventMatches = drawEventMatches(event);
          if (eventMatches.some(item => drawMatchContainsEala(item.match))) hasEala = true;
          for (const item of eventMatches) {
            const id = text(item.match.Id);
            if (id) roundByMatchId.set(id, roundNameFromDrawId(item.roundId) || "TBA");
          }
        }
        const matchesPayload = await dbHttpGetJson(WTA+"/tournaments/"+t.groupId+"/"+t.year+"/matches");
        const feedMatches = records(matchesPayload,"matches");
        const hasEalaInMatchFeed = feedMatches.some(m =>
          [m.PlayerIDA,m.PlayerIDB,m.PlayerIDA2,m.PlayerIDB2].some(id => stringValue(id) === String(EALA_ID))
        );
        if (!hasEala && !hasEalaInMatchFeed) continue;
        for (const m of feedMatches) {
          const state = text(m.MatchState).toUpperCase();
          if (!["F","C","FINISHED","COMPLETED"].includes(state)) continue;
          const aIds = [text(m.PlayerIDA),text(m.PlayerIDA2)].filter(Boolean);
          const bIds = [text(m.PlayerIDB),text(m.PlayerIDB2)].filter(Boolean);
          const ealaOnA = aIds.includes(String(EALA_ID));
          const ealaOnB = bIds.includes(String(EALA_ID));
          if (!ealaOnA && !ealaOnB) continue;
          const doublesMatch = text(m.DrawMatchType).toUpperCase() === "D" || text(m.MatchID).startsWith("LD");
          const category = doublesMatch ? "doubles" : "singles";
          const setScores: Array<[number,number]> = [];
          for (let i=1;i<=5;i++) {
            const a=num(m["ScoreSet"+i+"A"]), b=num(m["ScoreSet"+i+"B"]);
            if (a !== null && b !== null && (a !== 0 || b !== 0)) setScores.push([a,b]);
          }
          const winsA = setScores.filter(s=>s[0]>s[1]).length;
          const winsB = setScores.filter(s=>s[1]>s[0]).length;
          if (winsA === winsB || setScores.length === 0) continue;
          const ealaWon = ealaOnA ? winsA>winsB : winsB>winsA;
          const ealaSide = ealaOnA ? aIds : bIds;
          const opponentSide = ealaOnA ? bIds : aIds;
          const ealaPartnerId = doublesMatch ? (ealaSide.find(id=>id!==String(EALA_ID)) ?? "") : "";
          const opponentIds = doublesMatch ? opponentSide.slice(0,2) : [opponentSide.find(id=>id!==String(EALA_ID)) ?? ""];
          const sideAName = [text(m.PlayerNameFirstA),text(m.PlayerNameLastA)].filter(Boolean).join(" ").trim();
          const sideBName = [text(m.PlayerNameFirstB),text(m.PlayerNameLastB)].filter(Boolean).join(" ").trim();
          const sideA2Name = [text(m.PlayerNameFirstA2),text(m.PlayerNameLastA2)].filter(Boolean).join(" ").trim();
          const sideB2Name = [text(m.PlayerNameFirstB2),text(m.PlayerNameLastB2)].filter(Boolean).join(" ").trim();
          const opponentName = doublesMatch
            ? (ealaOnA ? [sideBName,sideB2Name] : [sideAName,sideA2Name]).filter(Boolean).join(" / ")
            : (ealaOnA ? sideBName : sideAName);
          const ealaPartnerName = doublesMatch ? (ealaOnA ? sideA2Name : sideB2Name) : "";
          const matchDateTime = text(m.MatchTimeStamp);
          if (!matchDateTime || !Number.isFinite(Date.parse(matchDateTime))) continue;
          const normalized: Row = {
            player_1:String(EALA_ID),
            player_2:opponentIds[0] ?? "",
            player_3:doublesMatch ? ealaPartnerId : "",
            player_4:doublesMatch ? (opponentIds[1] ?? "") : "",
            winner:ealaWon ? 1 : 2,
            scores:text(m.ScoreString).replace(/,/g," ").replace(/\s+/g," ").trim(),
            round_name:roundByMatchId.get(text(m.MatchID)) || wtaMatchRoundName(m,roundByMatchId),
            TournamentName:t.title || "WTA tournament",
            tourn_year:String(t.year),
            TournamentType:t.level,
            Surface:t.surface,
            city:t.city,
            MatchTimeStamp:matchDateTime,
            matchDate:matchDateTime,
            status:"completed",
            opponent:{fullName:opponentName || "Opponent"},
            tournament:{
              id:t.groupId, year:t.year, title:t.title, name:t.title,
              startDate:t.start, endDate:t.end, surface:t.surface, level:t.level,
              tournamentGroup:{id:t.groupId,name:t.title,level:t.level}
            }
          };
          normalized.id = stableEventId(normalized,category);
          if (doublesMatch) {
            normalized.team_name_1 = ["Alexandra Eala",ealaPartnerName].filter(Boolean).join(" / ");
            normalized.team_name_2 = opponentName;
            doubles.push(normalized);
          } else {
            singles.push(normalized);
          }
        }
      } catch (error) {
        console.error("Recent WTA tournament reconciliation failed:",t.groupId,t.year,error);
      }
    }
    const s = singles.length ? await upsertMatches(singles,"singles",new Map()) : 0;
    const d = doubles.length ? await upsertMatches(doubles,"doubles",new Map()) : 0;
    return {singles:s,doubles:d};
  } catch (error) {
    console.error("Recent WTA tournament reconciliation unavailable:",error);
    return {singles:0,doubles:0};
  }
}

async function authorized(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return false;
  const rows = await q("select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1", ["eala_sync_token"]);
  return token === String(rows[0]?.decrypted_secret ?? "");
}

async function dbHttpGetJson(url: string) {
  const rows = await q("select status, content from extensions.http_get($1::varchar)", [url]);
  const response = rows[0] as Row | undefined;
  const status = num(response?.status);
  if (status === null || status < 200 || status >= 300) {
    throw new Error("WTA HTTP returned " + String(response?.status ?? "unknown"));
  }
  const raw = text(response?.content);
  if (!raw) throw new Error("WTA HTTP returned empty content");
  return JSON.parse(raw);
}



async function refreshCanonicalMatches() {
  // The canonical table is the authoritative match ledger. It is rebuilt from
  // the successfully ingested source rows so stale/duplicate projections cannot
  // survive a source correction.
  await q("delete from public.eala_canonical_matches where player_id=$1",[EALA_ID]);
  await q(
    `delete from public.eala_matches
     where player_id=$1
       and (
         tournament_name ~* $2
         or coalesce(raw_json->>'TournamentName','') ~* $2
       )
       and coalesce(tournament_name,'') !~* $3`,
    [EALA_ID, EXHIBITION_EVENT.source, OFFICIAL_NATIONAL_TEAM.source]
  );
  await q(`
    insert into public.eala_canonical_matches
      (player_id,source,source_match_id,canonical_key,category,state,tournament_name,tournament_id,tournament_level,season_year,round_name,scheduled_at,played_at,opponent_name,eala_won,score,surface,venue,raw_json,source_seen_at,updated_at)
    select distinct on (x.canonical_key)
      x.player_id,x.source,x.source_match_id,x.canonical_key,x.category,x.state,x.tournament_name,
      x.tournament_id,x.tournament_level,x.season_year,x.round_name,x.scheduled_at,x.played_at,
      x.opponent_name,x.eala_won,x.score,x.surface,x.venue,x.raw_json,now(),now()
    from (
      select
        m.player_id,
        case when m.tournament_name ilike '%Asian Games%' then 'bornan' else 'wta' end as source,
        case
          when m.tournament_name ilike '%Asian Games%'
            then coalesce(m.raw_json->>'source_match_key',m.custom_id,m.event_id::text)
          else coalesce(nullif(m.raw_json->>'id',''),m.event_id::text)
        end as source_match_id,
        case
          when m.tournament_name ilike '%Asian Games%'
            then 'bornan|'||coalesce(m.raw_json->>'source_match_key',m.custom_id,m.event_id::text)
          else
            'wta|'||
            coalesce(nullif(m.raw_json->>'tourn_year',''),coalesce(m.season_id::text,''))||'|'||
            case
              -- When the match date is known, tournament IDs are optional
              -- metadata: WTA feed copies with/without an ID are the same match.
              when coalesce(m.match_start,m.match_date::timestamptz) is not null
                then coalesce(coalesce(m.match_start,m.match_date::timestamptz)::date::text,'')
              -- Undated historical records need tournament/round identity;
              -- otherwise unrelated matches in the same season can collapse.
              else 'undated|'||
                coalesce(m.tournament_id::text,
                  nullif(lower(regexp_replace(coalesce(m.tournament_name,''),'[^a-zA-Z0-9]+',' ','g')),''),
                  '')||'|'||coalesce(m.round_name,'')
            end||'|'||
            m.category||'|'||
            md5(array_to_string(
              ARRAY(
                SELECT player_id
                FROM unnest(array_remove(array[
                  nullif(m.raw_json->>'player_1',''),
                  nullif(m.raw_json->>'player_2',''),
                  nullif(m.raw_json->>'player_3',''),
                  nullif(m.raw_json->>'player_4','')
                ],null)) AS player_id
                ORDER BY player_id
              ),'|'))
        end as canonical_key,
        case
          when coalesce(m.raw_json->>'source_match_key',m.custom_id) like 'W.SINGLES-----------.%' then 'singles'
          when coalesce(m.raw_json->>'source_match_key',m.custom_id) like 'W.DOUBLES-----------.%' then 'doubles'
          else m.category
        end as category,
        case
          -- A populated winner field can also appear on draw/schedule rows.
          -- Only rows that the ingestion layer has actually marked completed
          -- are eligible to become canonical match results.
          when m.status='completed' and m.eala_won is not null then 'completed'
          when m.status='scheduled' or m.match_start is not null then 'scheduled'
          else 'event_only'
        end as state,
        m.tournament_name,m.tournament_id,
        coalesce(
          nullif(m.raw_json->'tournament'->>'level',''),
          case
            when m.raw_json->>'TournamentLevel'='GS' or m.raw_json->>'TournamentType'='GS' then 'Grand Slam'
            else nullif(m.raw_json->>'TournamentLevel','')
          end
        ) as tournament_level,
        coalesce(
          m.season_id,
          nullif(m.raw_json->>'tourn_year','')::integer,
          extract(year from coalesce(m.match_start,m.match_date::timestamptz))::integer
        ) as season_year,
        m.round_name,m.match_start as scheduled_at,
        case when m.status='completed' and m.eala_won is not null
          then coalesce(m.match_start,m.match_date::timestamptz)
        end as played_at,
        case
          when coalesce(m.raw_json->>'source_match_key',m.custom_id) like 'W.SINGLES-----------.%'
            or coalesce(m.raw_json->>'source_match_key',m.custom_id) like 'W.DOUBLES-----------.%'
            then case
              when m.raw_json->>'player_1'=m.player_id::text
                then nullif(m.raw_json->>'player_2','')
              when m.raw_json->>'player_2'=m.player_id::text
                then nullif(m.raw_json->>'player_1','')
              else null
            end
          else coalesce(
            m.raw_json->'opponent'->>'fullName',
            case when m.raw_json->>'player_1'=m.player_id::text then m.raw_json->>'team_name_2'
                 else m.raw_json->>'team_name_1' end
          )
        end as opponent_name,
        m.eala_won,m.raw_json->>'scores' as score,m.surface,m.raw_json->>'city' as venue,m.raw_json
      from public.eala_matches m
      where m.player_id=$1
        and (
          coalesce(m.tournament_name,'') ~* $3
          or coalesce(m.tournament_name,'') !~* $2
        )
    ) x
    order by x.canonical_key,
             (x.eala_won is not null) desc,
             (x.tournament_id is not null) desc,
             length(coalesce(x.tournament_name,'')) desc,
             (nullif(x.round_name,'') is not null and upper(x.round_name)<>'TBA') desc,
             (x.scheduled_at is not null) desc,
             x.source_match_id desc
  `,[EALA_ID, EXHIBITION_EVENT.source, OFFICIAL_NATIONAL_TEAM.source]);
}

const SYNC_INTERVAL_12_HOURS = 12 * 60 * 60 * 1000;
const SYNC_INTERVAL_1_HOUR = 60 * 60 * 1000;
const SYNC_INTERVAL_15_MINUTES = 15 * 60 * 1000;

async function syncSchedule() {
  const now = Date.now();
  const [nextRows, latestRows, lastRows, recentAsianRows] = await Promise.all([
    q(
      "select tournament, match_start, tournament_start, tournament_end from public.eala_next_match where player_id=$1 limit 1",
      [EALA_ID]
    ),
    q(
      "select coalesce(match_start, match_date::timestamptz) as latest_at, raw_json->'tournament'->>'startDate' as tournament_start, raw_json->'tournament'->>'endDate' as tournament_end from public.eala_matches where player_id=$1 and category='singles' and eala_won is not null order by coalesce(match_start, match_date::timestamptz) desc nulls last limit 1",
      [EALA_ID]
    ),
    q(
      "select started_at from public.eala_sync_runs where success=true order by started_at desc limit 1"
    ),
    q(
      "select coalesce(match_start, match_date::timestamptz) as asian_at from public.eala_matches where player_id=$1 and category='singles' and tournament_name ilike '%Asian Games%' and eala_won is not null and coalesce(match_start, match_date::timestamptz) >= now() - interval '72 hours' order by coalesce(match_start, match_date::timestamptz) desc limit 1",
      [EALA_ID]
    )
  ]);

  const next = nextRows[0] as Row | undefined;
  const latest = latestRows[0] as Row | undefined;
  const last = lastRows[0] as Row | undefined;
  const recentAsian = recentAsianRows[0] as Row | undefined;

  const nextStart = next?.match_start ? Date.parse(String(next.match_start)) : NaN;
  const tournamentStart = next?.tournament_start ? Date.parse(String(next.tournament_start)) : NaN;
  const tournamentEnd = next?.tournament_end ? inclusiveDateEnd(String(next.tournament_end)) : NaN;
  const latestAt = latest?.latest_at ? Date.parse(String(latest.latest_at)) : NaN;
  const latestTournamentStart = latest?.tournament_start ? Date.parse(String(latest.tournament_start)) : NaN;
  const latestTournamentEnd = latest?.tournament_end ? inclusiveDateEnd(String(latest.tournament_end)) : NaN;
  const latestTournamentActive =
    Number.isFinite(latestTournamentStart) &&
    Number.isFinite(latestTournamentEnd) &&
    latestTournamentStart <= now &&
    latestTournamentEnd >= now;
  const latestTournamentRecentlyEnded =
    Number.isFinite(latestTournamentEnd) &&
    latestTournamentEnd < now &&
    latestTournamentEnd >= now - 12 * 60 * 60 * 1000;

  const imminentMatch =
    Number.isFinite(nextStart) &&
    nextStart >= now - 6 * 60 * 60 * 1000 &&
    nextStart <= now + 24 * 60 * 60 * 1000;

  const recentMatch =
    Number.isFinite(latestAt) &&
    latestAt >= now - 6 * 60 * 60 * 1000 &&
    latestAt <= now;

  const recentAsianAt = recentAsian?.asian_at ? Date.parse(String(recentAsian.asian_at)) : NaN;
  const recentAsianMatch = Number.isFinite(recentAsianAt) && recentAsianAt >= now - 72 * 60 * 60 * 1000;

  const tournamentActive =
    (Number.isFinite(tournamentStart) &&
      Number.isFinite(tournamentEnd) &&
      tournamentStart <= now &&
      tournamentEnd >= now - 6 * 60 * 60 * 1000) ||
    latestTournamentActive;

  const tournamentImminent =
    Number.isFinite(tournamentStart) &&
    tournamentStart > now &&
    tournamentStart <= now + 24 * 60 * 60 * 1000;

  const tournamentRecentlyEnded =
    (Number.isFinite(tournamentEnd) &&
      tournamentEnd < now &&
      tournamentEnd >= now - 12 * 60 * 60 * 1000) ||
    latestTournamentRecentlyEnded;

  let interval = SYNC_INTERVAL_12_HOURS;
  let mode = "idle";

  const asianGamesActive = tournamentActive && String(next?.tournament ?? "").toLowerCase().includes("asian games");
  if(imminentMatch||recentMatch||asianGamesActive||recentAsianMatch||latestTournamentActive){
    interval=SYNC_INTERVAL_15_MINUTES;
    mode=asianGamesActive ? "asian_games_match_window" : latestTournamentActive ? "wta_tournament_window" : "match_window";
  }else if(tournamentActive||tournamentImminent||tournamentRecentlyEnded){
    interval=SYNC_INTERVAL_1_HOUR;
    mode=tournamentActive?"tournament":tournamentImminent?"upcoming_event":"recent_event";
  }

  const lastSync = last?.started_at ? Date.parse(String(last.started_at)) : NaN;
  const due =
    !Number.isFinite(lastSync) ||
    now - lastSync >= interval;

  return {
    due,
    mode,
    interval,
    intervalMinutes: interval / 60000,
    lastSync: Number.isFinite(lastSync) ? String(last.started_at) : null
  };
}


async function dashboardFingerprint() {
  const [matches, rankings] = await Promise.all([
    q("select canonical_key,category,state,tournament_name,tournament_level,season_year,round_name,scheduled_at,played_at,opponent_name,eala_won,score,surface,venue,raw_json from public.eala_canonical_matches where player_id=$1 order by canonical_key",[EALA_ID]),
    q("select ranking_type,ranking,ranking_date from public.eala_rankings where player_id=$1 order by ranking_type,ranking_date desc",[EALA_ID])
  ]);
  const payload = JSON.stringify({ matches, rankings });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
}

async function retryPendingRevalidations() {
  try {
    const pending = await q("select id from public.eala_sync_runs where revalidation_pending=true order by started_at asc limit 5");
    if (!pending.length) return { pending: 0, delivered: 0, failed: 0 };
    const secretRows = await q("select decrypted_secret from vault.decrypted_secrets where name=$1 limit 1",["didalexwin_revalidate_secret"]);
    const secret = text(secretRows[0]?.decrypted_secret);
    if (!secret) {
      console.error("Homepage cache revalidation is pending but its Vault secret is unavailable.");
      return { pending: pending.length, delivered: 0, failed: pending.length };
    }
    let delivered = 0, failed = 0;
    for (const row of pending) {
      let lastError = "", attemptsUsed = 0, sent = false;
      for (let attempt = 1; attempt <= 3; attempt++) {
        attemptsUsed++;
        try {
          const response = await fetch("https://didalexwin.com/api/revalidate", {
            method: "POST", headers: { Authorization: "Bearer " + secret, Accept: "application/json" }, body: "{}", signal: AbortSignal.timeout(10000)
          });
          if (!response.ok) throw new Error("Revalidation endpoint returned " + response.status + ": " + (await response.text()).slice(0, 300));
          await q("update public.eala_sync_runs set revalidation_pending=false,revalidation_attempts=revalidation_attempts+$1,revalidation_last_error=null where id=$2",[attemptsUsed,row.id]);
          delivered++; sent = true; break;
        } catch (error) {
          lastError = error instanceof Error ? error.message : String(error);
          console.error("Homepage cache revalidation attempt " + attempt + " failed for sync run " + row.id + ":", lastError);
          if (attempt < 3) await new Promise(resolve => setTimeout(resolve, attempt * 1000));
        }
      }
      if (!sent) {
        await q("update public.eala_sync_runs set revalidation_attempts=revalidation_attempts+$1,revalidation_last_error=$2 where id=$3",[attemptsUsed,lastError.slice(0,2000),row.id]);
        failed++;
      }
    }
    return { pending: pending.length, delivered, failed };
  } catch (error) {
    console.error("Failed to process pending homepage cache invalidations:", error);
    return { pending: 0, delivered: 0, failed: 1 };
  }
}

async function publishAlexFacebookMatches() {
  try {
    const secretRows = await q(
      "select decrypted_secret from vault.decrypted_secrets where name=$1 limit 1",
      ["alex_facebook_publish_secret"]
    );
    const secret = text(secretRows[0]?.decrypted_secret);
    if (!secret) return { ok: false, disabled: true, reason: "publisher_secret_not_configured" };

    // Send the canonical ledger, not the raw provider feed. This includes
    // previously published matches so a changed score/winner can update its
    // existing Facebook post rather than creating a duplicate.
    const matches = await q(
      `select canonical_key,category,state,tournament_name,round_name,played_at,scheduled_at,
              opponent_name,eala_won,score,
              raw_json->>'reason_code' as reason_code,
              raw_json->>'reason' as reason,
              raw_json->>'status' as raw_status,
              raw_json->>'result' as raw_result
       from public.eala_canonical_matches
       where player_id=$1
       order by coalesce(played_at,scheduled_at) desc nulls last`,
      [EALA_ID]
    );

    const response = await fetch("https://www.didhamzaplay.com/api/facebook/alex/publish", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + secret,
        "Accept": "application/json"
      },
      body: JSON.stringify({ matches }),
      signal: AbortSignal.timeout(30000)
    });
    const responseText = await response.text();
    let result: Row = {};
    try {
      const parsed = JSON.parse(responseText);
      if (parsed && typeof parsed === "object") result = parsed as Row;
    } catch {
      result = {};
    }
    if (!response.ok) {
      throw new Error("Facebook publisher returned HTTP " + response.status + ": " + responseText.slice(0, 300));
    }
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("ALEX_FACEBOOK_PUBLISH_SYNC_FAILED:", message);
    return { ok: false, error: message.slice(0, 500) };
  }
}

async function sync(force=false){
  const previousRevalidationRetries = await retryPendingRevalidations();
  const schedule = await syncSchedule();
  if(force) schedule.due=true;
  if (!schedule.due) {
    const facebookPublishing = await publishAlexFacebookMatches();
    return {
      ok: true,
      skipped: true,
      reason: "not_due",
      mode: schedule.mode,
      intervalMinutes: schedule.intervalMinutes,
      lastSync: schedule.lastSync,
      cacheInvalidationRetries: previousRevalidationRetries,
      facebookPublishing
    };
  }

  const lock=await q("select pg_try_advisory_lock($1) as locked",[SYNC_LOCK_KEY]);
  if(lock[0]?.locked !== true)return {skipped:true,reason:"sync_locked"};
  let runId:number|null=null;
  try{
    const run=await q("insert into public.eala_sync_runs(started_at) values(now()) returning id");
    runId=Number(run[0].id);
    const beforeDashboardFingerprint = await dashboardFingerprint();
    const [profile,singles,doubles]=await Promise.all([
      getJson(WTA+"/players/"+EALA_ID),
      getPlayerMatches("S"),
      getPlayerMatches("D")
    ]);
    const [sRank,dRank]=await Promise.all([
      getRanking("rankSingles","singles"),
      getRanking("rankDoubles","doubles")
    ]);
    const p=profile&&typeof profile==="object"?profile as Row:{},po=p.player&&typeof p.player==="object"?p.player as Row:p;
    await q("insert into public.eala_player(player_id,name,slug,country,profile_json,updated_at) values($1,$2,$3,$4,$5::jsonb,now()) on conflict(player_id) do update set name=excluded.name,slug=excluded.slug,country=excluded.country,profile_json=excluded.profile_json,updated_at=now()",[EALA_ID,text(po.fullName)||text(po.name)||"Alexandra Eala",text(po.slug)||"alexandra-eala",text(po.country)||"PHI",JSON.stringify(p)]);
    const year=new Date().getUTCFullYear();
    const exactStarts=await resolveExactMatchStarts(singles.filter(m=>completed(m)&&seasonYear(m)===year&&!exactMatchStart(m)));
    const sc=await upsertMatches(singles,"singles",exactStarts),dc=await upsertMatches(doubles,"doubles",new Map());
    const drawResults=await syncRecentWtaTournamentResults();
    let rc=0;
    for(const [item,kind] of [[sRank,"singles"],[dRank,"doubles"]] as const){
      const ranking=item.ranking;
      if(ranking===null)continue;
      const rankingDate=dateOnly(item.row?.rankedAt) || dateOnly(item.row?.rankingDate);
      if(!rankingDate)continue;
      await q("insert into public.eala_rankings(player_id,ranking_type,ranking,ranking_date,raw_json,updated_at) values($1,$2,$3,$4,$5::jsonb,now()) on conflict(player_id,ranking_type,ranking_date) do update set ranking=excluded.ranking,raw_json=excluded.raw_json,updated_at=now()",[EALA_ID,kind,ranking,rankingDate,JSON.stringify(item.row)]);
      rc++;
    }
    const candidates:NextMatchCandidate[]=[];
    const cy=(a:Row[])=>a.filter(m=>completed(m)&&seasonYear(m)===year);
    const asianGamesCandidate=await syncAsianGamesCandidate();
    await refreshCanonicalMatches();
    if(asianGamesCandidate)candidates.push(asianGamesCandidate);

    // Season totals are calculated from the canonical ledger, not the raw
    // WTA/Bornan ingestion tables, so duplicate source representations cannot
    // inflate the public record.
    const canonicalSeasonRows=await q(
      "select category,tournament_name,round_name,eala_won,raw_json from public.eala_canonical_matches where player_id=$1 and season_year=$2 and eala_won is not null",
      [EALA_ID,year]
    );
    const cs=canonicalSeasonRows.filter((row:Row)=>row.category==="singles");
    const cd=canonicalSeasonRows.filter((row:Row)=>row.category==="doubles");
    const roundRank=(r:string)=>({R128:1,R64:2,R32:3,R16:4,Q:5,S:6,F:7} as Record<string,number>)[r]??0;
    const wins=(a:Row[])=>a.filter(m=>m.eala_won===true).length;
    const losses=(a:Row[])=>a.filter(m=>m.eala_won===false).length;
    const titles=(a:Row[])=>a.filter(m=>text(m.round_name)==="F"&&m.eala_won===true&&!/125/.test(text(m.tournament_name))).length;
    const slamKeys:Record<string,string>={"AUSTRALIAN OPEN":"Australian Open","ROLAND GARROS":"French Open","FRENCH OPEN":"French Open","WIMBLEDON":"Wimbledon","US OPEN":"US Open"};
    const grandSlams:Record<string,{wins:number,losses:number,best:string,bestYear:number|null}>={};
    const bestRank:Record<string,number>={};
    const stageRank=(m:Row)=>text(m.qpm_flag).toUpperCase()==="Q" ? (num(m.tourn_round)??0) : roundRank(text(m.round_name));
    const bestLabel=(m:Row)=>text(m.qpm_flag).toUpperCase()==="Q" ? ("Q"+String(num(m.tourn_round)??"")) : (({R128:"1R",R64:"2R",R32:"3R",R16:"4R",Q:"QF",S:"SF",F:"F"} as Record<string,string>)[text(m.round_name)] ?? text(m.round_name));
    for(const m of singles){
      if(!completed(m))continue;
      const name=tournamentName(m).toUpperCase(),key=Object.entries(slamKeys).find(([needle])=>name.includes(needle))?.[1];
      if(!key)continue;
      grandSlams[key]??={wins:0,losses:0,best:"",bestYear:null};
      if(text(m.qpm_flag).toUpperCase()!=="Q"){ if(won(m)===true)grandSlams[key].wins++; if(won(m)===false)grandSlams[key].losses++; }
      const year=seasonYear(m);
      const rank=stageRank(m),current=bestRank[key]??0,currentYear=grandSlams[key].bestYear;
      if(rank>current || (rank===current && year!==null && (currentYear===null || Number(year)>Number(currentYear)))){ bestRank[key]=rank; grandSlams[key].best=bestLabel(m); grandSlams[key].bestYear=year===null?null:Number(year); }
    }
    await q("insert into public.eala_season_stats(player_id,season_year,singles_wins,singles_losses,doubles_wins,doubles_losses,singles_titles,doubles_titles,grand_slam_singles,grand_slam_doubles,raw_json,updated_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11::jsonb,now()) on conflict(player_id,season_year) do update set singles_wins=excluded.singles_wins,singles_losses=excluded.singles_losses,doubles_wins=excluded.doubles_wins,doubles_losses=excluded.doubles_losses,singles_titles=excluded.singles_titles,doubles_titles=excluded.doubles_titles,grand_slam_singles=excluded.grand_slam_singles,grand_slam_doubles=excluded.grand_slam_doubles,raw_json=excluded.raw_json,updated_at=now()",[EALA_ID,year,wins(cs),losses(cs),wins(cd),losses(cd),titles(cs),titles(cd),JSON.stringify(grandSlams),"{}",JSON.stringify({source:"canonical",season_year:year,synced_at:new Date().toISOString()})]);
    await q("insert into public.eala_stats(player_id,singles_wins,singles_losses,doubles_wins,doubles_losses,singles_titles,doubles_titles,highest_singles_ranking,highest_doubles_ranking,grand_slam_singles,grand_slam_doubles,raw_json,updated_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12::jsonb,now()) on conflict(player_id) do update set singles_wins=excluded.singles_wins,singles_losses=excluded.singles_losses,doubles_wins=excluded.doubles_wins,doubles_losses=excluded.doubles_losses,singles_titles=excluded.singles_titles,doubles_titles=excluded.doubles_titles,highest_singles_ranking=least(coalesce(public.eala_stats.highest_singles_ranking,excluded.highest_singles_ranking),excluded.highest_singles_ranking),highest_doubles_ranking=least(coalesce(public.eala_stats.highest_doubles_ranking,excluded.highest_doubles_ranking),excluded.highest_doubles_ranking),grand_slam_singles=excluded.grand_slam_singles,grand_slam_doubles=excluded.grand_slam_doubles,raw_json=excluded.raw_json,updated_at=now()",[EALA_ID,wins(cs),losses(cs),wins(cd),losses(cd),titles(cs),titles(cd),sRank.ranking,dRank.ranking,JSON.stringify(grandSlams),"{}",JSON.stringify({source:"canonical",synced_at:new Date().toISOString(),season_year:year})]);
    const upcoming=singles
      .filter(m=>!completed(m)&&text(m.player_2)!=="BYE")
      .map(m=>({m,d:knownMatchDate(m),start:matchStart(m)}))
      .filter(x=>x.d&&Date.parse(x.d+"T23:59:59Z")>=Date.now()-3600000)
      .sort((a,b)=>Date.parse(a.d)-Date.parse(b.d))[0];

    if(upcoming){
      const m=upcoming.m;
      const t=tournament(m);
      const source=num(m.id)??num(m.eventId)??num(m.event_id)??num(m.matchId);
      candidates.push({
        source:"wta:match",
        tournament:tournamentName(m),
        roundName:text(m.round_name)||"TBA",
        opponent:opponent(m),
        matchDate:upcoming.d||null,
        matchStart:upcoming.start||null,
        confidence:"match",
        tournamentStart:text(t.startDate)||null,
        tournamentEnd:text(t.endDate)||null,
        surface:text(m.Surface)||text(m.surface)||null,
        venue:text(m.city)||null,
        sourceEventId:source,
        rawJson:{...m,scheduled_date:upcoming.d||null}
      });
    }

    const wtaTournamentCandidate=await discoverWtaTournamentCandidate();
    if(wtaTournamentCandidate)candidates.push(wtaTournamentCandidate);

    let selectedNextMatch=selectNextMatchCandidate(candidates);

    if(
      selectedNextMatch?.source==="bornan:asian-games" &&
      selectedNextMatch.confidence==="event" &&
      selectedNextMatch.opponent==="TBA"
    ){
      const existingRows=await q(
        "select tournament,round_name,opponent,match_date,match_start,surface,venue,tournament_start,tournament_end,source_event_id,raw_json from public.eala_next_match where player_id=$1 limit 1",
        [EALA_ID]
      );
      const existing=existingRows[0] as Row|undefined;
      const raw=existing?.raw_json&&typeof existing.raw_json==="object"?existing.raw_json as Row:{};
      if(
        existing &&
        String(existing.tournament??"").toLowerCase().includes("asian games") &&
        String(raw.selected_source??"").toLowerCase().includes("bornan:asian-games") &&
        raw.bracket_resolved===true &&
        String(existing.opponent??"").trim() &&
        String(existing.opponent??"").toUpperCase()!=="TBA"
      ){
        selectedNextMatch={
          source:"bornan:asian-games",
          tournament:String(existing.tournament),
          roundName:String(existing.round_name??"TBA"),
          opponent:String(existing.opponent),
          matchDate:existing.match_date?String(existing.match_date):null,
          matchStart:existing.match_start?String(existing.match_start):null,
          confidence:"match",
          tournamentStart:existing.tournament_start?String(existing.tournament_start):null,
          tournamentEnd:existing.tournament_end?String(existing.tournament_end):null,
          surface:existing.surface?String(existing.surface):null,
          venue:existing.venue?String(existing.venue):null,
          sourceEventId:existing.source_event_id?Number(existing.source_event_id):null,
          rawJson:raw
        };
      }
    }

    if(selectedNextMatch){
      await q(
        "insert into public.eala_next_match(player_id,tournament,round_name,opponent,match_date,match_start,surface,venue,tournament_start,tournament_end,source_event_id,raw_json,updated_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,now()) on conflict(player_id) do update set tournament=excluded.tournament,round_name=excluded.round_name,opponent=excluded.opponent,match_date=excluded.match_date,match_start=excluded.match_start,surface=excluded.surface,venue=excluded.venue,tournament_start=excluded.tournament_start,tournament_end=excluded.tournament_end,source_event_id=excluded.source_event_id,raw_json=excluded.raw_json,updated_at=now()",
        [
          EALA_ID,
          selectedNextMatch.tournament,
          selectedNextMatch.roundName,
          selectedNextMatch.opponent,
          selectedNextMatch.matchDate,
          selectedNextMatch.matchStart,
          selectedNextMatch.surface,
          selectedNextMatch.venue,
          selectedNextMatch.tournamentStart,
          selectedNextMatch.tournamentEnd,
          selectedNextMatch.sourceEventId,
          JSON.stringify({...selectedNextMatch.rawJson,selected_source:selectedNextMatch.source})
        ]
      );
    }

    if(!selectedNextMatch){
      // Never leave a completed fixture as the "next match". Keep event-only
      // tournament placeholders, but expire any specific match whose start passed.
      await q("delete from public.eala_next_match where player_id=$1 and ((coalesce(match_start,match_date::timestamptz) is not null and coalesce(match_start,match_date::timestamptz)<now()-interval '6 hours') or (coalesce(match_start,match_date::timestamptz) is null and tournament_end is not null and tournament_end<now()-interval '6 hours'))",[EALA_ID]);
      const retainedRows=await q(
        "select tournament,round_name,opponent,match_date,match_start,surface,venue,tournament_start,tournament_end,source_event_id,raw_json from public.eala_next_match where player_id=$1 limit 1",
        [EALA_ID]
      );
      const retained=retainedRows[0] as Row|undefined;
      if(retained && text(retained.tournament)){
        const raw=retained.raw_json&&typeof retained.raw_json==="object"?retained.raw_json as Row:{};
        selectedNextMatch={
          source:text(raw.selected_source)||"wta:tournament",
          tournament:String(retained.tournament),
          roundName:String(retained.round_name??"TBA"),
          opponent:String(retained.opponent??"TBA"),
          matchDate:isoTimestamp(retained.match_date)?.slice(0,10) ?? null,
          matchStart:isoTimestamp(retained.match_start),
          confidence:retained.opponent && !isUnnamedOpponent(retained.opponent)?"match":"event",
          tournamentStart:isoTimestamp(retained.tournament_start),
          tournamentEnd:isoTimestamp(retained.tournament_end),
          surface:retained.surface?String(retained.surface):null,
          venue:retained.venue?String(retained.venue):null,
          sourceEventId:retained.source_event_id?Number(retained.source_event_id):null,
          rawJson:raw
        };
      }
    }
    if(selectedNextMatch){
      selectedNextMatch=seedAsbClassic2027Opener(selectedNextMatch);
      await q(
        "update public.eala_next_match set round_name=$2,opponent=$3,match_date=$4,match_start=$5,surface=$6,venue=$7,updated_at=now() where player_id=$1",
        [EALA_ID,selectedNextMatch.roundName,selectedNextMatch.opponent,selectedNextMatch.matchDate,selectedNextMatch.matchStart,selectedNextMatch.surface,selectedNextMatch.venue]
      );
    }
        await q("delete from public.eala_canonical_matches where player_id=$1 and raw_json->>'canonical_role'='next_fixture'",[EALA_ID]);
    if(selectedNextMatch){
      const nextDate = selectedNextMatch.matchDate || null;
      const nextTime = selectedNextMatch.matchStart || null;
      const nextSeason = Number((isoTimestamp(nextDate) || selectedNextMatch.tournamentStart || "").slice(0,4)) || null;
      const nextSource = selectedNextMatch.source.startsWith("bornan") ? "bornan" : "wta";
      const nextSourceId = text(selectedNextMatch.rawJson.draw_match_id) ||
        text(selectedNextMatch.rawJson.match_key) ||
        String(selectedNextMatch.sourceEventId ?? [selectedNextMatch.tournament,selectedNextMatch.roundName,selectedNextMatch.opponent].join("|"));
      const nextKey = ["next",nextSource,selectedNextMatch.tournament,selectedNextMatch.roundName,selectedNextMatch.opponent,nextDate || selectedNextMatch.tournamentStart || ""].join("|");
      const nextState = nextTime || nextDate ? "scheduled" :
        !isUnnamedOpponent(selectedNextMatch.opponent) ? "confirmed" : "event_only";
      const nextRaw = {
        ...selectedNextMatch.rawJson,
        canonical_role:"next_fixture",
        selected_source:selectedNextMatch.source,
        match_date:nextDate,
        tournament_start:selectedNextMatch.tournamentStart,
        tournament_end:selectedNextMatch.tournamentEnd,
        confidence:selectedNextMatch.confidence
      };
      await q(
        "insert into public.eala_canonical_matches(player_id,source,source_match_id,canonical_key,category,state,tournament_name,tournament_id,tournament_level,season_year,round_name,scheduled_at,played_at,opponent_name,eala_won,score,surface,venue,raw_json,source_seen_at,updated_at) values($1,$2,$3,$4,'singles',$5,$6,$7,$8,$9,$10,$11,null,$12,null,null,$13,$14,$15::jsonb,now(),now())",
        [EALA_ID,nextSource,nextSourceId,nextKey,nextState,selectedNextMatch.tournament,isAsbClassic2027(selectedNextMatch)?1049:null,isAsbClassic2027(selectedNextMatch)?"WTA 250":null,nextSeason,selectedNextMatch.roundName,nextTime,selectedNextMatch.opponent,selectedNextMatch.surface,selectedNextMatch.venue,JSON.stringify(nextRaw)]
      );
    }
const nextMatchExists=(await q("select 1 from public.eala_next_match where player_id=$1 limit 1",[EALA_ID])).length>0;
    const afterDashboardFingerprint = await dashboardFingerprint();
    const dashboardChanged = beforeDashboardFingerprint !== afterDashboardFingerprint;
    await q("update public.eala_sync_runs set finished_at=now(),success=true,matches_singles=$1,matches_doubles=$2,rankings_updated=$3,next_match_found=$4,revalidation_pending=$5 where id=$6",[sc,dc,rc,nextMatchExists,dashboardChanged,runId]);
    const cacheInvalidation = dashboardChanged ? await retryPendingRevalidations() : { pending: 0, delivered: 0, failed: 0 };
    const facebookPublishing = await publishAlexFacebookMatches();
    return {ok:true,singles:sc+drawResults.singles,doubles:dc+drawResults.doubles,drawResults,nextMatch:nextMatchExists,dashboardChanged,cacheInvalidation,facebookPublishing};
  }catch(e){
    if(runId!==null)await q("update public.eala_sync_runs set finished_at=now(),success=false,error_message=$1 where id=$2",[e instanceof Error?e.message:String(e),runId]);
    throw e;
  }finally{
    try{await q("select pg_advisory_unlock($1)",[SYNC_LOCK_KEY]);}catch(unlockError){console.error("Failed to release sync advisory lock:",unlockError);}
  }
}
function playerIdsMatch(value: unknown): boolean {
  if (typeof value === "string" || typeof value === "number") return String(value) === String(EALA_ID);
  if (Array.isArray(value)) return value.some(playerIdsMatch);
  if (typeof value === "object" && value !== null) return Object.values(value as Row).some(playerIdsMatch);
  return false;
}

function roundNameFromDrawId(roundId: number | null) {
  return ({1:"F",2:"S",3:"Q",4:"R16",5:"R32",6:"R64",7:"R128"} as Record<number,string>)[roundId ?? 0] ?? "";
}

function roundNameFromTournamentRoundId(roundId: number | null, drawSize: number | null) {
  if (roundId === null || !drawSize || roundId < 1) return "";
  const roundsByDrawSize: Record<number, string[]> = {
    32: ["R32", "R16", "Q", "S", "F"],
    64: ["R64", "R32", "R16", "Q", "S", "F"],
    96: ["R128", "R64", "R32", "R16", "Q", "S", "F"],
    128: ["R128", "R64", "R32", "R16", "Q", "S", "F"],
  };
  return roundsByDrawSize[drawSize]?.[roundId - 1] ?? "";
}

function drawEvents(payload: unknown): Row[] {
  if (!payload || typeof payload !== "object") return [];
  const raw = (payload as Row).drawInfo;
  if (!Array.isArray(raw)) return [];
  const events: Row[] = [];
  for (const item of raw) {
    let value: unknown = item;
    if (typeof item === "string") {
      try { value = JSON.parse(item); } catch { continue; }
    }
    if (!value || typeof value !== "object") continue;
    const eventList = (((value as Row).Draws as Row | undefined)?.Events as Row | undefined)?.Event;
    if (!Array.isArray(eventList)) continue;
    for (const event of eventList) {
      if (event && typeof event === "object") events.push(event as Row);
    }
  }
  return events;
}

function drawMatchPlayers(match: Row): Row[] {
  const pts = ((match.Players as Row | undefined)?.PT);
  if (!Array.isArray(pts)) return [];
  return pts.filter((pt): pt is Row => !!pt && typeof pt === "object");
}

function drawPlayerId(pt: Row) {
  const player = pt.Player && typeof pt.Player === "object" ? pt.Player as Row : {};
  const id = num(player.id);
  return id ?? null;
}

function drawPlayerName(pt: Row) {
  const player = pt.Player && typeof pt.Player === "object" ? pt.Player as Row : {};
  return text(pt.PTDisplayLine) || [text(player.FirstName), text(player.SurName)].filter(Boolean).join(" ").trim();
}

function drawMatchContainsEala(match: Row) {
  return drawMatchPlayers(match).some(pt => drawPlayerId(pt) === EALA_ID);
}

function drawEventMatches(event: Row) {
  const rounds = (((event.Results as Row | undefined)?.Round));
  if (!Array.isArray(rounds)) return [] as Array<{roundId:number,match:Row}>;
  const result: Array<{roundId:number,match:Row}> = [];
  for (const round of rounds) {
    if (!round || typeof round !== "object") continue;
    const roundId = num((round as Row).roundId);
    const matches = (round as Row).Match;
    if (roundId === null || !Array.isArray(matches)) continue;
    for (const match of matches) {
      if (match && typeof match === "object") result.push({ roundId, match: match as Row });
    }
  }
  return result;
}

function drawLinePositions(event: Row) {
  const lines = (((event.Draw as Row | undefined)?.DrawLine));
  const positions = new Map<number,{pos:number,name:string}>();
  if (!Array.isArray(lines)) return positions;
  for (const line of lines) {
    if (!line || typeof line !== "object") continue;
    const pos = num((line as Row).Pos);
    if (pos === null) continue;
    const player = (line as Row).Players && typeof (line as Row).Players === "object"
      ? ((line as Row).Players as Row).Player
      : null;
    if (!player || typeof player !== "object") continue;
    const id = num((player as Row).id) ?? 0;
    const name = text((line as Row).DisplayLine) || text((player as Row).PlayerDisplayLine);
    positions.set(id, { pos, name });
  }
  return positions;
}

function findDrawOpponent(event: Row, current: Row, currentRoundId: number) {
  const players = drawMatchPlayers(current);
  const other = players.find(pt => drawPlayerId(pt) !== EALA_ID);
  if (other) {
    const name = drawPlayerName(other);
    if (isQualifierOpponent(name)) return "Qualifier";
    const id = drawPlayerId(other);
    if (id !== null && id !== 0 && name && !/^bye$|^n\/a$/i.test(name)) return name;
    if (name && !/^bye$|^n\/a$/i.test(name) && !isQualifierOpponent(name)) return name;
  }
  const direct = players.find(pt => {
    const id = drawPlayerId(pt);
    return id !== null && id !== 0 && id !== EALA_ID && !/^bye$|^n\/a$/i.test(drawPlayerName(pt));
  });
  if (direct) return drawPlayerName(direct);

  const positions = drawLinePositions(event);
  const ealaInfo = positions.get(EALA_ID);
  if (!ealaInfo) return "TBA";
  const blockStart = Math.floor((ealaInfo.pos - 1) / 4) * 4 + 1;
  const previous = drawEventMatches(event).filter(item => item.roundId === currentRoundId + 1 && !drawMatchContainsEala(item.match));
  const feeder = previous.find(item => drawMatchPlayers(item.match).some(pt => {
    const id = drawPlayerId(pt);
    if (id === null || id === 0 || id === EALA_ID) return false;
    const info = positions.get(id);
    return !!info && info.pos >= blockStart && info.pos <= blockStart + 3;
  }));
  if (!feeder) return "TBA";

  const feederPlayers = drawMatchPlayers(feeder.match).filter(pt => {
    const id = drawPlayerId(pt);
    return id !== null && id !== 0 && id !== EALA_ID && !/^bye$|^n\/a$/i.test(drawPlayerName(pt));
  });
  const finished = num(feeder.match.finished) === 1 || text(feeder.match.mState).toUpperCase() === "F";
  if (finished) {
    const winnerCode = text((feeder.match.Result as Row | undefined)?.winnerPTId);
    const winner = feederPlayers.find(pt => text(pt.id) === winnerCode);
    if (winner) return drawPlayerName(winner);
  }
  if (feederPlayers.length === 1) return drawPlayerName(feederPlayers[0]);
  if (feederPlayers.length >= 2) return "Winner of " + feederPlayers.slice(0, 2).map(drawPlayerName).join(" / ");
  return "TBA";
}


async function discoverWtaTournamentCandidate():Promise<NextMatchCandidate|null>{
      try {
        const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const to = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const tournamentPayload = await getJson(
          WTA+"/tournaments/?page=0&pageSize=100&excludeLevels=ITF&from="+from+"&to="+to
        );
        const upcomingTournaments = records(tournamentPayload)
          .map(item => {
            const group = item.tournamentGroup && typeof item.tournamentGroup === "object" ? item.tournamentGroup as Row : {};
            return {
              groupId: num(group.id),
              year: num(item.year),
              start: text(item.startDate),
              end: text(item.endDate),
              title: text(item.title),
              surface: text(item.surface)
            };
          })
          .filter(item => {
            const now = Date.now();
            const starts = Date.parse(item.start);
            const ends = inclusiveDateEnd(item.end);
            if (item.groupId === null || item.year === null || !Number.isFinite(starts) || !Number.isFinite(ends)) return false;
            // Include tournaments that are already in progress as well as
            // tournaments starting in the next 60 days. The previous 36-hour
            // start-date window incorrectly skipped Singapore after it had
            // been underway for more than 36 hours.
            return ends >= now - 6 * 60 * 60 * 1000 && starts <= now + 60 * 24 * 60 * 60 * 1000;
          })
          .sort((a,b) => {
            const now = Date.now();
            const aActive = Date.parse(a.start) <= now && inclusiveDateEnd(a.end) >= now;
            const bActive = Date.parse(b.start) <= now && inclusiveDateEnd(b.end) >= now;
            if (aActive !== bActive) return aActive ? -1 : 1;
            return Date.parse(a.start)-Date.parse(b.start);
          });

        let placeholder: Row | null = null;
        let placeholderDrawPayload: unknown = null;
        for (const t of upcomingTournaments.slice(0, 8)) {
          if (t.groupId === null || t.year === null) continue;
          try {
            const feedCandidate = await discoverWtaMatchFeedCandidate(t as Row);
            if (feedCandidate && (!isUnnamedOpponent(feedCandidate.opponent) || isQualifierOpponent(feedCandidate.opponent))) {
              return feedCandidate;
            }
          } catch (error) {
            console.error("WTA upcoming match-feed lookup failed:",t.groupId,t.year,error);
          }
          try {
            const drawPayload = await dbHttpGetJson(WTA+"/tournaments/"+t.groupId+"/"+t.year+"/draw");
            const drawEvent = drawEvents(drawPayload).find(event =>
              text(event.EventTypeCode) === "LS" || /Women's Singles/i.test(text(event.DrawTypeTitle))
            );
            if (drawEvent) {
              const lines = ((drawEvent.Draw as Row | undefined)?.DrawLine);
              const hasEala = Array.isArray(lines) && lines.some(line =>
                !!line && typeof line === "object" && playerIdsMatch((line as Row).Players)
              );
              if (hasEala) {
                const hasUnplayedSinglesMatch = drawEventMatches(drawEvent).some(item =>
                  drawMatchContainsEala(item.match) &&
                  num(item.match.finished) !== 1 &&
                  text(item.match.mState).toUpperCase() !== "F"
                );
                const tournamentAlreadyStarted = Number.isFinite(Date.parse(t.start)) && Date.parse(t.start) <= Date.now();
                // A tournament Eala has already exited from must not block
                // discovery of her next entered tournament.
                if (tournamentAlreadyStarted && !hasUnplayedSinglesMatch) continue;
                placeholder = t as Row;
                placeholderDrawPayload = drawPayload;
                break;
              }
            }
          } catch {}
          try {
            const payload = await getJson(WTA+"/tournaments/"+t.groupId+"/"+t.year+"/players");
            const players = records(payload,"players").length ? records(payload,"players") : records(payload);
            if (players.some(playerIdsMatch)) {
              const tournamentAlreadyStarted = Number.isFinite(Date.parse(t.start)) && Date.parse(t.start) <= Date.now();
              if (tournamentAlreadyStarted) continue;
              placeholder = t as Row;
              break;
            }
          } catch {}
        }

        if (placeholder) {
          let tournamentRecord: { tournament:string; roundName:string; opponent:string; matchStart:string|null; source:Record<string,unknown> } = { tournament: text(placeholder.title) || "Upcoming tournament", roundName: "TBA", opponent: "TBA", matchStart: null, source: {source:"WTA tournament entry",entry_confirmed:true} };
          try {
            const drawPayload = placeholderDrawPayload ?? await dbHttpGetJson(WTA+"/tournaments/"+placeholder.groupId+"/"+placeholder.year+"/draw");
            const drawEvent = drawEvents(drawPayload).find(event =>
              text(event.EventTypeCode) === "LS" || /Women's Singles/i.test(text(event.DrawTypeTitle))
            );
            if (drawEvent) {
              const drawSize = num(drawEvent.DrawSize) ?? 32;
              const drawMatches = drawEventMatches(drawEvent);
              const future = drawMatches
                .filter(item => drawMatchContainsEala(item.match) && num(item.match.finished) !== 1 && text(item.match.mState).toUpperCase() !== "F")
                .sort((a,b) => a.roundId - b.roundId)[0];
              if (future) {
                const roundName = roundNameFromDrawId(future.roundId) || "TBA";
                const matchPlayers = drawMatchPlayers(future.match);
                const opponentName = findDrawOpponent(drawEvent, future.match, future.roundId);
                let timeStamp = text(future.match.MatchTimeStamp);
                if(!timeStamp){
                  try{
                    const matchPayload=await dbHttpGetJson(WTA+"/tournaments/"+placeholder.groupId+"/"+placeholder.year+"/matches");
                    const tournamentMatches=records(matchPayload,"matches");
                    const ealaMatch=tournamentMatches.find(match=>{
                      const p1=stringValue(match.PlayerIDA),p2=stringValue(match.PlayerIDB);
                      const drawId=text(future.match.Id);
                      return (drawId && drawId===text(match.MatchID)) ||
                        (p1===String(EALA_ID)||p2===String(EALA_ID)) &&
                        (!text(match.MatchState)||!["F","C"].includes(text(match.MatchState).toUpperCase()));
                    });
                    if(ealaMatch)timeStamp=text(ealaMatch.MatchTimeStamp);
                  }catch(error){
                    console.error("Upcoming tournament match-feed lookup failed:",error);
                  }
                }
                const scheduledDate = timeStamp ? dateOnly(timeStamp) : "";
                tournamentRecord = {
                  tournament: text(drawEvent.TournamentTitle) || text(placeholder.title) || "Upcoming tournament",
                  roundName,
                  opponent: opponentName,
                  matchStart: timeStamp && !Number.isNaN(Date.parse(timeStamp)) ? timeStamp : null,
                  source: {
                    source:"WTA tournament draw",
                    draw_match_id:text(future.match.Id),
                    draw_round_id:future.roundId,
                    draw_size:drawSize,
                    ...(scheduledDate ? {scheduled_date:scheduledDate} : {})
                  }
                };
              }
            }
          } catch {}
          if(
            tournamentRecord.source.source==="WTA tournament entry" &&
            Number.isFinite(Date.parse(text(placeholder.start))) &&
            Date.parse(text(placeholder.start))<=Date.now()
          )return null;

          return {
            source:"wta:tournament",
            tournament:tournamentRecord.tournament,
            roundName:tournamentRecord.roundName,
            opponent:tournamentRecord.opponent,
            matchDate:tournamentRecord.source.scheduled_date ? text(tournamentRecord.source.scheduled_date) : null,
            matchStart:tournamentRecord.matchStart,
            confidence:"match",
            tournamentStart:text(placeholder.start)||null,
            tournamentEnd:text(placeholder.end)||null,
            surface:text(placeholder.surface)||null,
            venue:null,
            sourceEventId:null,
            rawJson:tournamentRecord.source
          };
        }
      } catch(error) {
        console.error("Next-match fallback discovery failed:", error);
      }

  return null;
}

async function getPlayerMatches(type:string){
  const matches:Row[]=[];
  const seen=new Set<string>();
  let previousPageSignature="";
  for(let page=0;page<MAX_MATCH_PAGES;page++){
    const payload=await getJson(
      WTA+"/players/"+EALA_ID+"/matches?page="+page+"&pageSize="+MATCH_PAGE_SIZE+
      "&id="+EALA_ID+"&year=&type="+type+"&sort=desc&tournamentGroupId="
    );
    const rows=records(payload,"matches");
    if(rows.length===0)break;
    const signature=rows.map((row,index)=>{
      const id=num(row.id)??num(row.eventId)??num(row.event_id)??num(row.matchId);
      return id===null?String(index)+":"+matchKey(row,type):String(id);
    }).join(",");
    if(page>0&&signature===previousPageSignature)break;
    previousPageSignature=signature;
    let newRows=0;
    for(const row of rows){
      const id=num(row.id)??num(row.eventId)??num(row.event_id)??num(row.matchId)??null;
      const key=id===null?matchKey(row,type):String(id);
      if(seen.has(key))continue;
      seen.add(key);
      matches.push(row);
      newRows++;
    }
    if(rows.length<MATCH_PAGE_SIZE||newRows===0)break;
  }
  return matches;
}

async function resolveExactMatchStarts(candidates:Row[]){
  const resolved=new Map<string,string>();
  const groups=new Map<string,{groupId:number,year:number,drawSize:number|null,candidates:Row[]}>();
  for(const candidate of candidates){
    if(exactMatchStart(candidate))continue;
    const t=tournament(candidate);
    const group=t.tournamentGroup&&typeof t.tournamentGroup==="object"?t.tournamentGroup as Row:{};
    const groupId=num(group.id)??num(t.id)??num(candidate.tournamentId);
    const year=num(t.year)??num(candidate.tourn_year);
    const drawSize=num(t.singlesDrawSize);
    if(groupId===null||year===null)continue;
    const key=String(groupId)+":"+String(year);
    const existing=groups.get(key);
    if(existing)existing.candidates.push(candidate);
    else groups.set(key,{groupId,year,drawSize,candidates:[candidate]});
  }

  const groupList=[...groups.values()];
  for(let offset=0;offset<groupList.length;offset+=4){
    await Promise.all(groupList.slice(offset,offset+4).map(async group=>{
      try{
        const payload=await dbHttpGetJson(WTA+"/tournaments/"+group.groupId+"/"+group.year+"/matches");
        const matches=records(payload,"matches");
        for(const candidate of group.candidates){
          const candidateP1=stringValue(candidate.player_1),candidateP2=stringValue(candidate.player_2);
          const candidateOpponent=candidateOpponentName(candidate);
          const candidateOpponentId=opponentId(candidate);
          const exact=matches
            .filter(m=>num(m.PlayerIDA)===EALA_ID||num(m.PlayerIDB)===EALA_ID)
            .map(m=>({
              m,
              ts:text(m.MatchTimeStamp),
              opponentIdMatch:!!candidateOpponentId && (stringValue(m.PlayerIDA)===candidateOpponentId || stringValue(m.PlayerIDB)===candidateOpponentId),
              idMatch:!!candidateP1&&!!candidateP2&&[stringValue(m.PlayerIDA),stringValue(m.PlayerIDB)].some(id=>id===candidateP1||id===candidateP2),
              nameMatch:nameMatches(candidateOpponent,feedOpponentLastName(m))
            }))
            .filter(x=>x.ts&&!Number.isNaN(Date.parse(x.ts)))
            .filter(x=>x.opponentIdMatch||x.nameMatch||x.idMatch)
            .sort((a,b)=>Number(b.opponentIdMatch)-Number(a.opponentIdMatch)||Number(b.nameMatch)-Number(a.nameMatch)||Number(b.idMatch)-Number(a.idMatch)||Date.parse(b.ts)-Date.parse(a.ts))[0];
          if(exact)resolved.set(matchKey(candidate,"singles"),exact.ts);
        }
      }catch(error){
        console.error("Exact match feed refresh failed for tournament",group.groupId,group.year,error);
      }
    }));
  }
  return resolved;
}

Deno.serve(async(req)=>{
  if(req.method!=="GET"&&req.method!=="POST")return Response.json({error:"Method not allowed"},{status:405});
  try{
    if(!(await authorized(req))) return Response.json({ok:false,error:"Unauthorized"},{status:401});
    const force=new URL(req.url).searchParams.get("force")==="1";
    return Response.json(await sync(force));
  }catch(e){
    console.error(e);
    return Response.json({ok:false,error:e instanceof Error?e.message:"Sync failed"},{status:500});
  }
});
