"use client";

import { useEffect, useState } from "react";
import { seasonNoticeParagraphs } from "../../lib/season-notice";

type Props = {
  initialNow: number;
  scheduledAt: string;
  openerArchived: boolean;
};

export default function SeasonUpdate({ initialNow, scheduledAt, openerArchived }: Props) {
  const [now, setNow] = useState(initialNow);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const kickoff = Date.parse(scheduledAt);
    const delay = Number.isFinite(kickoff) ? kickoff - Date.now() : Number.POSITIVE_INFINITY;
    const timeout =
      delay > 0 && delay < 24 * 60 * 60 * 1000 ? window.setTimeout(tick, delay + 50) : undefined;
    const interval = window.setInterval(tick, 30_000);
    return () => {
      if (timeout !== undefined) window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [scheduledAt]);

  const paragraphs = seasonNoticeParagraphs({
    now,
    scheduledAt,
    openerArchived,
  });

  return (
    <section className="season-update" aria-label="Season update">
      <span className="season-update-label">SEASON UPDATE</span>
      {paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </section>
  );
}
