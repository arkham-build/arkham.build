import type { Faq } from "@arkham-build/shared";
import i18n from "@/utils/i18n";
import type { Metadata } from "@/store/slices/metadata.types";

export type RulesVersions = Metadata["rulesVersions"];

export const FAQ_SOURCE_FAMILIES = [
  { family: "rules_form", prefix: "rules-form", versioned: false },
  { family: "grimoire", prefix: "grimoire-", versioned: true },
  { family: "faq", prefix: "faq-", versioned: true },
] as const;

export type FaqSourceFamily = (typeof FAQ_SOURCE_FAMILIES)[number]["family"];

export function getFaqEntryDate(faq: Faq, rulesVersions: RulesVersions) {
  return faq.date ?? rulesVersions[faq.citation]?.date;
}

export function formatFaqSourceFamily(family: FaqSourceFamily) {
  return i18n.t(`rules.faq.sources.${family}`);
}

export function formatFaqCitation(citation: string) {
  const source = FAQ_SOURCE_FAMILIES.find(({ prefix }) =>
    citation.startsWith(prefix),
  );

  if (!source) return citation;

  const label = formatFaqSourceFamily(source.family);

  return source.versioned
    ? `${label} v${citation.slice(source.prefix.length)}`
    : label;
}
