import type { Faq } from "@arkham-build/shared";
import type { Metadata } from "@/store/slices/metadata.types";

type RulesVersions = Metadata["rulesVersions"];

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
