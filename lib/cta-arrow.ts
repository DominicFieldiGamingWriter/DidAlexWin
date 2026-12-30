export const CTA_ARROW = "→";

const TRAILING_ARROW = /(?:→|->|➔|➜)\s*$/;

export function hasTrailingCtaArrow(text: string) {
  return TRAILING_ARROW.test(text.trim());
}
