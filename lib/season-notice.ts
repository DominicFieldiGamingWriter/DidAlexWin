export const ASB_CLASSIC_2027_OPENER_FALLBACK_ISO = "2027-01-05T04:30:00.000Z";
export const SEASON_NOTICE_LATEST_RESULT_AT = "2027-01-11T00:00:00.000Z";

export type SeasonNoticeInput = {
  now?: number;
  scheduledAt?: string | null;
  openerArchived?: boolean;
};

function openerScheduledAt(scheduledAt: string | null | undefined) {
  const value = scheduledAt?.trim() || ASB_CLASSIC_2027_OPENER_FALLBACK_ISO;
  return Number.isFinite(Date.parse(value)) ? value : ASB_CLASSIC_2027_OPENER_FALLBACK_ISO;
}

export function formatSeasonNoticeDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Tue 5 Jan";
  const weekday = date.toLocaleDateString("en-GB", {
    weekday: "short",
    timeZone: "UTC",
  });
  const rest = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return `${weekday} ${rest}`;
}

export function openerHasStarted({
  now = Date.now(),
  scheduledAt,
  openerArchived = false,
}: SeasonNoticeInput) {
  if (openerArchived) return true;
  const kickoff = Date.parse(openerScheduledAt(scheduledAt));
  return Number.isFinite(kickoff) && now >= kickoff;
}

export function seasonNoticeParagraphs({
  now = Date.now(),
  scheduledAt,
  openerArchived = false,
}: SeasonNoticeInput = {}) {
  if (now >= Date.parse(SEASON_NOTICE_LATEST_RESULT_AT)) {
    return [
      "Alex Eala's latest result is shown below.",
      "The next match appears below when it is scheduled.",
    ];
  }

  const dateLabel = formatSeasonNoticeDate(openerScheduledAt(scheduledAt));
  if (openerHasStarted({ now, scheduledAt, openerArchived })) {
    return [
      `Alex Eala opened her 2027 season at the ASB Classic in Auckland on ${dateLabel}.`,
    ];
  }

  return [
    "Alex Eala opens the 2027 season at the ASB Classic in Auckland.",
    `Her first match is on ${dateLabel}.`,
  ];
}
