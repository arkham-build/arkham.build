import type { Faq } from "@arkham-build/shared";
import type { Metadata } from "@/store/slices/metadata.types";

type RulesVersions = Metadata["rulesVersions"];

export const FAQ_TYPES = ["cards", "scenarios", "general"] as const;

export type FaqType = (typeof FAQ_TYPES)[number];

export function getFaqEntryDate(faq: Faq, rulesVersions: RulesVersions) {
  return faq.date ?? rulesVersions[faq.citation]?.date;
}

export function sortFaqNewestFirst(faqs: Faq[], rulesVersions: RulesVersions) {
  return faqs
    .map((faq) => ({ faq, date: getFaqEntryDate(faq, rulesVersions) ?? "" }))
    .toSorted(
      (a, b) => b.date.localeCompare(a.date) || a.faq.position - b.faq.position,
    )
    .map(({ faq }) => faq);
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

const FAQ_SOURCE_FAMILIES = [
  { family: "rules-form", prefix: "rules-form", versioned: false },
  { family: "grimoire", prefix: "grimoire-", versioned: true },
  { family: "faq", prefix: "faq-", versioned: true },
] as const;

export type FaqSourceFamily = (typeof FAQ_SOURCE_FAMILIES)[number]["family"];

export type FaqSourceVersion = {
  citation: string;
  count: number;
  date: string | undefined;
  version: string;
};

export type FaqSource = {
  citations: string[];
  count: number;
  family: FaqSourceFamily;
  versions: FaqSourceVersion[];
};

export function buildFaqSourceTree(
  faqs: Faq[],
  rulesVersions: RulesVersions,
): FaqSource[] {
  const countByCitation = new Map<string, number>();

  for (const faq of faqs) {
    countByCitation.set(
      faq.citation,
      (countByCitation.get(faq.citation) ?? 0) + 1,
    );
  }

  return FAQ_SOURCE_FAMILIES.flatMap(({ family, prefix, versioned }) => {
    const versions = [...countByCitation]
      .filter(([citation]) => citation.startsWith(prefix))
      .map(([citation, count]) => ({
        citation,
        count,
        date: rulesVersions[citation]?.date,
        version: citation.slice(prefix.length),
      }))
      .toSorted(compareVersionsNewestFirst);

    if (!versions.length) return [];

    return {
      citations: versions.map((version) => version.citation),
      count: versions.reduce((sum, version) => sum + version.count, 0),
      family,
      versions: versioned ? versions : [],
    };
  });
}

function compareVersionsNewestFirst(a: FaqSourceVersion, b: FaqSourceVersion) {
  return (
    (b.date ?? "").localeCompare(a.date ?? "") ||
    b.version.localeCompare(a.version, undefined, { numeric: true })
  );
}

export type FaqSourceSelectionState = "checked" | "mixed" | "unchecked";

export function getSourceSelectionState(
  citations: string[],
  selected: string[],
): FaqSourceSelectionState {
  const selectedCount = citations.filter((citation) =>
    selected.includes(citation),
  ).length;

  if (!selectedCount) return "unchecked";
  return selectedCount === citations.length ? "checked" : "mixed";
}

export function toggleSourceCitations(citations: string[], selected: string[]) {
  if (getSourceSelectionState(citations, selected) === "checked") {
    return selected.filter((citation) => !citations.includes(citation));
  }

  return [...new Set([...selected, ...citations])];
}
