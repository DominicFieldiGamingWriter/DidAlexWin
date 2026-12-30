import { hasTrailingCtaArrow } from "../../lib/cta-arrow";

export default function CtaArrow({ label }: { label?: string }) {
  if (label && hasTrailingCtaArrow(label)) return null;

  return (
    <span className="cta-arrow" aria-hidden="true">
      →
    </span>
  );
}
