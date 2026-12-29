export function formatDate(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatDateShort(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateRange(start: unknown, end: unknown) {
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

export function titleCase(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "—";
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replace(/\bUs\b/g, "US")
    .replace(/\bDc\b/g, "DC")
    .replace(/\bWta\b/g, "WTA")
    .replace(/\bPh\b/g, "PH");
}

export function formatTournament(value: unknown) {
  const text = titleCase(value);
  if (text === "—") return text;
  const withoutSponsor = text
    .replace(/\s+Presented By\s+.*?(?=\s+-\s+|$)/i, "")
    .trim();
  const concise = withoutSponsor.split(/\s+-\s+/)[0]?.trim() || withoutSponsor;
  if (concise === "Us Open") return "US Open";
  if (/^Asb Classic$/i.test(concise) || /^Auckland$/i.test(concise)) {
    return "ASB Classic";
  }
  return concise;
}

export function displayPersonName(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "Opponent";
  const cleaned = value.trim().replace(/\s+/g, " ");
  const parts = cleaned.split(" ");

  // Bornan feeds sometimes store names as "SURNAME Firstname".
  if (
    parts.length >= 2 &&
    parts[0] === parts[0].toUpperCase() &&
    /[A-Z]/.test(parts[0]) &&
    parts[parts.length - 1] !== parts[parts.length - 1].toUpperCase()
  ) {
    const surname = titleCase(parts[0]);
    const given = parts.slice(1).join(" ");
    return `${given} ${surname}`.trim();
  }

  return parts
    .map((part) => {
      const hasLetters = /[A-Za-z]/.test(part);
      if (!hasLetters || part !== part.toUpperCase()) return part;
      return part
        .toLowerCase()
        .replace(/(^|[-'’])([a-z])/g, (_match, prefix, letter) => prefix + letter.toUpperCase());
    })
    .join(" ");
}

export function roundText(round: unknown) {
  const map: Record<string, string> = {
    R128: "Round of 128",
    R64: "Round of 64",
    R32: "Round of 32",
    R16: "Round of 16",
    Q: "Quarterfinal",
    Q1: "Qualifying first round",
    Q2: "Qualifying second round",
    Q3: "Qualifying third round",
    S: "Semifinal",
    F: "Final",
    TBA: "TBA",
  };
  const key = String(round ?? "").trim();
  if (map[key]) return map[key];
  if (!key) return "—";
  if (/^[0-9]R$/.test(key) || key === key.toUpperCase()) return key;
  return titleCase(key);
}

export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function orientedScore(value: string | null, ealaWon: boolean | null) {
  if (!value?.trim()) return null;
  const sets = value.trim().split(/\s+/).map((set) => {
    const [first = "", secondRaw = ""] = set.split("-");
    return { first, second: secondRaw.replace(/\(.*/, ""), a: Number(first), b: Number(secondRaw) };
  });
  const aWins = sets.filter((s) => Number.isFinite(s.a) && Number.isFinite(s.b) && s.a > s.b).length;
  const bWins = sets.filter((s) => Number.isFinite(s.a) && Number.isFinite(s.b) && s.b > s.a).length;
  const ealaIsFirst = ealaWon === true ? aWins >= bWins : ealaWon === false ? aWins < bWins : true;
  return sets.map((s) => (ealaIsFirst ? `${s.first}-${s.second}` : `${s.second}-${s.first}`)).join(" ");
}

export function scoreLabel(score: string | null) {
  if (!score) return null;
  return score.replace(/\s+/g, ", ");
}

export function winRate(wins: number, losses: number) {
  const played = wins + losses;
  return played ? ((wins / played) * 100).toFixed(1) + "%" : "—";
}
