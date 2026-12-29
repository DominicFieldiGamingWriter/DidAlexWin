import { resultText } from "../../lib/result";
import { getEalaDashboardFromSupabase } from "../../lib/supabase";
import BrandHero from "./brand-hero";
import SiteNav from "./site-nav";

export default async function PageShell({
  children,
}: {
  children: React.ReactNode;
}) {
  let answer = "—";
  let showStatus = false;

  try {
    const data = await getEalaDashboardFromSupabase();
    answer = resultText(data.latestMatch);
    showStatus = true;
  } catch {
    showStatus = false;
  }

  return (
    <main className="page inner-page">
      <BrandHero answer={answer} heading="home-link" showStatus={showStatus} />
      <SiteNav className="page-nav hero-nav" />
      {children}
    </main>
  );
}
