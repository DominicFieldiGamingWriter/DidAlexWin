import type { MetadataRoute } from "next";
import { getIndexableMatches } from "../lib/matches";
import { hubLastModified } from "../lib/sitemap";
import { SITE_URL } from "../lib/site";
import { getEalaDashboardFromSupabase } from "../lib/supabase";

export const revalidate = 43200;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [matches, data] = await Promise.all([
    getIndexableMatches(),
    getEalaDashboardFromSupabase(),
  ]);
  const latestMatch = matches[0] ?? null;
  const lastmodInput = {
    lastUpdated: data.lastUpdated,
    latestMatchDate: latestMatch?.dateIso ?? null,
    latestMatchUpdated: latestMatch?.updatedAt ?? null,
  };

  const hubPages: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "daily", priority: 1 },
    { path: "/matches", changeFrequency: "daily", priority: 0.9 },
    { path: "/stats", changeFrequency: "daily", priority: 0.8 },
    { path: "/schedule", changeFrequency: "daily", priority: 0.8 },
    { path: "/faq", changeFrequency: "weekly", priority: 0.7 },
    { path: "/about", changeFrequency: "monthly", priority: 0.6 },
    { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
  ];

  const staticPages: MetadataRoute.Sitemap = hubPages.map((page) => ({
    url: new URL(page.path, SITE_URL).toString(),
    lastModified: hubLastModified({ path: page.path, ...lastmodInput }),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  const matchPages: MetadataRoute.Sitemap = matches.map((match) => ({
    url: new URL(`/matches/${match.slug}`, SITE_URL).toString(),
    lastModified: match.dateIso ?? match.updatedAt,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticPages, ...matchPages];
}
