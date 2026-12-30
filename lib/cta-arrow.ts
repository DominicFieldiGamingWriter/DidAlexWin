export const CTA_ARROW = "→";
export const CTA_ARROW_SUFFIX = " →";

const TRAILING_ARROW = /(?:→|->|➔|➜)\s*$/;

export function hasTrailingCtaArrow(text: string) {
  return TRAILING_ARROW.test(text.trim());
}

const TRAILING_ARROWS = /(?:\s*(?:→|->|➔|➜))+\s*$/;

export function withCtaArrow(label: string) {
  const trimmed = label.trimEnd().replace(TRAILING_ARROWS, "").trimEnd();
  return `${trimmed}${CTA_ARROW_SUFFIX}`;
}
