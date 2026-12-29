export default function PageShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return <main className="page inner-page">{children}</main>;
}
