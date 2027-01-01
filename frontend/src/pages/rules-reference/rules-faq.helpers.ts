import type { Faq } from "@arkham-build/shared";
import type { Metadata } from "@/store/slices/metadata.types";

type RulesVersions = Metadata["rulesVersions"];

export const FAQ_TYPES = ["cards", "scenarios", "general"] as const;

export type FaqType = (typeof FAQ_TYPES)[number];

export function getFaqEntryDate(faq: Faq, rulesVersions: RulesVersions) {
  return faq.date ?? rulesVersions[faq.citation]?.date;
}

export function sortFaqNewestFirst(faqs: Faq[], rulesVersions: RulesVersions) {
  const dates = new Map(
    faqs.map((faq) => [faq.id, getFaqEntryDate(faq, rulesVersions) ?? ""]),
  );

  return faqs.toSorted((a, b) => {
    const dateA = dates.get(a.id) ?? "";
    const dateB = dates.get(b.id) ?? "";

    if (dateA !== dateB) return dateA < dateB ? 1 : -1;
    return a.position - b.position;
  });
}

export function classifyFaq(faq: Faq) {
  const types: FaqType[] = [];

  if (faq.card_codes?.length) types.push("cards");
  if (faq.scenario_codes?.length || faq.cycles?.length) types.push("scenarios");
  if (!types.length) types.push("general");

  return types;
}

export function countByType(faqs: Faq[]) {
  const counts: Record<FaqType, number> = {
    cards: 0,
    scenarios: 0,
    general: 0,
  };

  for (const faq of faqs) {
    for (const type of classifyFaq(faq)) counts[type] += 1;
  }

  return counts;
}
