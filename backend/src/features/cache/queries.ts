import { type Selectable, sql } from "kysely";
import type { Database } from "../../db/db.ts";
import type { Card } from "../../db/schema.types.ts";

type CardColumn = Exclude<keyof Card, "bonded_count" | "translations">;

type CardTranslation = Record<string, unknown>;

export type CacheCardRow = Pick<Selectable<Card>, CardColumn> & {
  translation?: CardTranslation | null | undefined;
};

const CARD_COLUMN_MAP = {
  abbreviation: true,
  alternate_of: true,
  attachments: true,
  back_flavor: true,
  back_illustrator: true,
  back_link: true,
  back_name: true,
  back_subname: true,
  back_text: true,
  back_traits: true,
  back_type: true,
  bonded_to: true,
  clues: true,
  clues_fixed: true,
  code: true,
  cost: true,
  customization_change: true,
  customization_options: true,
  customization_text: true,
  deck_limit: true,
  deck_options: true,
  deck_requirements: true,
  doom: true,
  doom_per_investigator: true,
  double_sided: true,
  duplicate_of: true,
  encounter_code: true,
  encounter_position: true,
  enemy_damage: true,
  enemy_evade: true,
  enemy_evade_per_investigator: true,
  enemy_fight: true,
  enemy_fight_per_investigator: true,
  enemy_horror: true,
  errata_date: true,
  exceptional: true,
  exile: true,
  faction_code: true,
  faction2_code: true,
  faction3_code: true,
  flavor: true,
  health: true,
  health_per_investigator: true,
  hidden: true,
  id: true,
  illustrator: true,
  is_unique: true,
  myriad: true,
  name: true,
  official: true,
  pack_code: true,
  pack_position: true,
  permanent: true,
  position: true,
  preview: true,
  quantity: true,
  reprint_of: true,
  restrictions: true,
  sanity: true,
  shroud: true,
  shroud_per_investigator: true,
  side_deck_options: true,
  side_deck_requirements: true,
  skill_agility: true,
  skill_combat: true,
  skill_intellect: true,
  skill_wild: true,
  skill_willpower: true,
  slot: true,
  stage: true,
  starts_in_hand: true,
  starts_in_play: true,
  sticky_mulligan: true,
  subname: true,
  subtype_code: true,
  taboo_set_id: true,
  taboo_text_change: true,
  taboo_xp: true,
  tags: true,
  text: true,
  traits: true,
  type_code: true,
  vengeance: true,
  victory: true,
  xp: true,
} as const satisfies Record<CardColumn, true>;

export const CARD_COLUMNS = Object.keys(CARD_COLUMN_MAP) as CardColumn[];

export function getDataVersionByLocale(db: Database, locale: string) {
  return db
    .selectFrom("data_version")
    .selectAll()
    .where("locale", "=", locale)
    .executeTakeFirstOrThrow();
}

export function getCardsForLocale(
  db: Database,
  locale: string,
): Promise<CacheCardRow[]> {
  const baseQuery = db.selectFrom("card").select(CARD_COLUMNS);

  if (locale === "en") {
    return baseQuery.execute();
  }

  return baseQuery
    .select(
      sql<CardTranslation | null>`jsonb_path_query_first(
        translations,
        '$[*] ? (@.locale == $locale)',
        jsonb_build_object('locale', ${locale}::text)
      )`.as("translation"),
    )
    .execute();
}
