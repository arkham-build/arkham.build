import {
  type ApiCard,
  decodeDeckRequirements,
  decodeRestrictions,
} from "@arkham-build/shared";
import type { ItemTranslation } from "../../lib/json-data.types.ts";
import { CARD_COLUMNS, type CacheCardRow } from "./queries.ts";

const CARD_TRANSLATED_KEYS = [
  "back_flavor",
  "back_name",
  "back_subname",
  "back_text",
  "back_traits",
  "customization_change",
  "customization_text",
  "flavor",
  "name",
  "slot",
  "subname",
  "taboo_text_change",
  "text",
  "traits",
] as const;

const CARD_TRANSLATED_KEY_SET = new Set<string>(CARD_TRANSLATED_KEYS);

const NAME_TRANSLATED_KEYS = ["name"] as const;
const CAMPAIGN_TRANSLATED_KEYS = ["name", "campaign_guide_url"] as const;
const SCENARIO_TRANSLATED_KEYS = [
  "name",
  "campaign_guide_location",
  "rules_insert_url",
] as const;

export function applyNameLocaleTranslations<T>(
  input: T & { translations?: ItemTranslation<T>[] },
  locale: string,
) {
  return applyLocaleTranslations(input, locale, NAME_TRANSLATED_KEYS);
}

export function applyCampaignLocaleTranslations<T>(
  input: T & { translations?: ItemTranslation<T>[] },
  locale: string,
) {
  return applyLocaleTranslations(input, locale, CAMPAIGN_TRANSLATED_KEYS);
}

export function applyScenarioLocaleTranslations<T>(
  input: T & { translations?: ItemTranslation<T>[] },
  locale: string,
) {
  return applyLocaleTranslations(input, locale, SCENARIO_TRANSLATED_KEYS);
}

function applyLocaleTranslations<T>(
  input: T & { translations?: ItemTranslation<T>[] },
  locale: string,
  translatedKeys: readonly string[],
) {
  const match: Record<string, unknown> | undefined = input.translations?.find(
    (translation) => translation.locale === locale,
  );

  const output: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (key === "translations") continue;

    if (translatedKeys.includes(key)) {
      output[`real_${key}`] = value;
      if (match && Object.hasOwn(match, key)) {
        output[key] = match[key];
      }
    } else {
      output[key] = value;
    }
  }

  if (match) {
    for (const key of translatedKeys) {
      if (!Object.hasOwn(output, key) && Object.hasOwn(match, key)) {
        output[key] = match[key];
      }
    }
  }

  return output;
}

export function mapCardRowToV1Card(card: CacheCardRow) {
  const output: Record<string, unknown> = {};

  for (const key of CARD_COLUMNS) {
    if (
      key === "bonded_to" ||
      key === "duplicate_of" ||
      key === "alternate_of" ||
      key === "back_link"
    ) {
      continue;
    }

    const value = card[key];

    if (CARD_TRANSLATED_KEY_SET.has(key)) {
      if (value != null) {
        output[`real_${key}`] = value;
      }
      continue;
    }

    if (value != null && (value !== false || key === "exceptional")) {
      output[key] = value;
    }
  }

  if (card.translation) {
    for (const key of CARD_TRANSLATED_KEYS) {
      if (Object.hasOwn(card.translation, key)) {
        output[key] = card.translation[key];
      }
    }
  }

  if (card.tags) {
    const tags = decodeTags(card.tags);
    if (tags.includes("hd")) output["heals_damage"] = true;
    if (tags.includes("hh")) output["heals_horror"] = true;
    output["tags"] = tags;
  }

  if (card.customization_options) {
    output["customization_options"] = (
      card.customization_options as { tags?: string }[]
    ).map((option) => {
      if (!option.tags) return option;
      const tags = decodeTags(option.tags);
      if (tags.includes("hd")) output["heals_damage"] = true;
      if (tags.includes("hh")) output["heals_horror"] = true;
      return { ...option, tags };
    });
  }

  if (card.errata_date) {
    output["errata_date"] = card.errata_date.toISOString().slice(0, 10);
  }

  if (card.restrictions) {
    output["restrictions"] = decodeRestrictions(card.restrictions);
  }

  if (card.deck_requirements) {
    output["deck_requirements"] = decodeDeckRequirements(
      card.deck_requirements,
    );
  }

  if (card.side_deck_requirements) {
    output["side_deck_requirements"] = decodeDeckRequirements(
      card.side_deck_requirements,
    );
  }

  if (card.duplicate_of) {
    output["duplicate_of_code"] = card.duplicate_of;
  }

  if (card.alternate_of) {
    output["alternate_of_code"] = card.alternate_of;
  }

  if (card.back_link) {
    output["back_link_id"] = card.back_link;
  }

  if (
    card.type_code === "investigator" &&
    (card.code.startsWith("90") ||
      card.code.startsWith("98") ||
      card.code.startsWith("99") ||
      card.bonded_to)
  ) {
    output["alt_art_investigator"] = true;
  }

  return output as ApiCard;
}

function decodeTags(tags: string) {
  return tags.split(".").map((tag) => tag.trim());
}
