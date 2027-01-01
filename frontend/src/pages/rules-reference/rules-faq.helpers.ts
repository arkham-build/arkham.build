import type { Faq, JsonDataRulesVersion } from "@arkham-build/shared";
import type { Metadata } from "@/store/slices/metadata.types";
import { displayAttribute } from "@/utils/card-utils";
import { FAQ_SOURCE_FAMILIES, type FaqSourceFamily } from "@/utils/faq";
import { displayPackName } from "@/utils/formatting";
import { prepareSearchText } from "@/utils/fuzzy";
import { getRulesSearchNeedle } from "./rules-search";

export const FAQ_TYPES = ["cards", "scenarios", "general"] as const;

export type FaqType = (typeof FAQ_TYPES)[number];

export function sortFaqNewestFirst(faqs: Faq[]) {
  return faqs.toSorted(
    (a, b) =>
      (b.date ?? "").localeCompare(a.date ?? "") || a.position - b.position,
  );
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

type FaqSourceVersion = {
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
  rulesVersions: JsonDataRulesVersion[],
): FaqSource[] {
  const dateByCitation = new Map(
    rulesVersions.map((version) => [version.citation, version.date]),
  );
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
        date: dateByCitation.get(citation),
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

type FaqSourceSelectionState = "checked" | "mixed" | "unchecked";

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

type FaqFilters = {
  query: string;
  sources: string[];
  types: FaqType[];
};

export function filterFaq(
  faqs: Faq[],
  searchTextById: Map<number, string>,
  filters: FaqFilters,
) {
  const { query, sources, types } = filters;
  const needle = getRulesSearchNeedle(query);

  return faqs.filter(
    (faq) =>
      (!sources.length || sources.includes(faq.citation)) &&
      (!types.length ||
        classifyFaq(faq).some((type) => types.includes(type))) &&
      (!needle || needle.test(searchTextById.get(faq.id) ?? "")),
  );
}

export function buildFaqSearchTextById(faqs: Faq[], metadata: Metadata) {
  return new Map(
    faqs.map((faq) => {
      const names = [
        ...(faq.card_codes ?? []).flatMap((code) => {
          const card = metadata.cards[code];
          return [
            displayAttribute(card, "name"),
            card?.real_name,
            displayAttribute(card, "subname"),
            card?.real_subname,
          ];
        }),
        ...(faq.scenario_codes ?? []).flatMap((code) => {
          const scenario = metadata.scenarios[code];
          if (!scenario) return [];

          const campaign = scenario.campaign_code
            ? metadata.campaigns[scenario.campaign_code]
            : undefined;

          return [
            displayPackName(scenario),
            scenario.real_name,
            campaign?.name,
            campaign?.real_name,
          ];
        }),
        ...(faq.cycles ?? []).flatMap((code) => {
          const cycle = metadata.cycles[code];

          return [
            ...(cycle ? [displayPackName(cycle), cycle.real_name] : []),
            ...getCycleCampaigns(code, metadata).flatMap((campaign) => [
              displayPackName(campaign),
              campaign.real_name,
            ]),
          ];
        }),
      ];

      const text = [faq.question, faq.ruling, ...names]
        .join(" ")
        .replaceAll(/<[^>]*>/g, " ")
        .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replaceAll("**", "")
        .replaceAll(/\s+/g, " ");

      return [faq.id, prepareSearchText(text)];
    }),
  );
}

export function getCycleCampaigns(cycleCode: string, metadata: Metadata) {
  return Object.values(metadata.campaigns).filter(
    (campaign) =>
      campaign.cycle_code === cycleCode && !campaign.variant_of_code,
  );
}
