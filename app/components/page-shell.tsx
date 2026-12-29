import SiteNav from "./site-nav";

export default function PageShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="page inner-page">
      <SiteNav />
      {children}
    </main>
  );
}
