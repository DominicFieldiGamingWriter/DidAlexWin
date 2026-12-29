import type { MetadataRoute } from "next";
import { getIndexableMatches } from "../lib/matches";
import { SITE_URL } from "../lib/site";

export const revalidate = 43200;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const matches = await getIndexableMatches();

  const staticPages: MetadataRoute.Sitemap = [
    { url: new URL("/", SITE_URL).toString(), changeFrequency: "daily", priority: 1 },
    { url: new URL("/matches", SITE_URL).toString(), changeFrequency: "daily", priority: 0.9 },
    { url: new URL("/stats", SITE_URL).toString(), changeFrequency: "daily", priority: 0.8 },
    { url: new URL("/schedule", SITE_URL).toString(), changeFrequency: "daily", priority: 0.8 },
    { url: new URL("/faq", SITE_URL).toString(), changeFrequency: "weekly", priority: 0.7 },
    { url: new URL("/about", SITE_URL).toString(), changeFrequency: "monthly", priority: 0.6 },
    { url: new URL("/privacy", SITE_URL).toString(), changeFrequency: "yearly", priority: 0.3 },
  ];

  const matchPages: MetadataRoute.Sitemap = matches.map((match) => ({
    url: new URL(`/matches/${match.slug}`, SITE_URL).toString(),
    lastModified: match.dateIso ?? match.updatedAt,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticPages, ...matchPages];
}
