import * as z from "zod/mini";
import {
  COMPARISON_OPERATOR,
  FACTION_ORDER,
  PLAYER_TYPE_ORDER,
} from "../lib/constants.ts";

/* Attachments */

const AttributeFilterSchema = z.object({
  attribute: z.string(),
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  operator: z.nullish(z.enum(COMPARISON_OPERATOR)),
});

export type AttributeFilter = z.infer<typeof AttributeFilterSchema>;

const AttachmentsSchema = z
  .object({
    code: z.string().register(z.globalRegistry, {
      description:
        "Code of the card that this attachment is based on. For example '05002' for Joe Diamond.",
    }),
    filters: z.array(AttributeFilterSchema).register(z.globalRegistry, {
      description: "List of filters that describe which cards can be attached.",
    }),
    name: z.string().register(z.globalRegistry, {
      description: "Name of this attachment. For example 'Hunch Deck'.",
    }),
    icon: z.string().register(z.globalRegistry, {
      description:
        "Icon for this attachment. This can be one of two things: a URL to an image, or the name of an icon from the Lucide icon set. In the latter case, use the format 'lucide://<icon_name>'.",
    }),
    limit: z.nullish(z.number()).register(z.globalRegistry, {
      description:
        "Maximum number of copies of a single card in this attachment.",
    }),
    requiredCards: z
      .nullish(z.record(z.string(), z.number()))
      .register(z.globalRegistry, {
        description:
          "Cards that are required to be in the deck for this attachment to be valid.",
      }),
    targetSize: z.number().register(z.globalRegistry, {
      description: "Number of cards that can be attached to this card.",
    }),
    traits: z.nullish(z.array(z.string())).register(z.globalRegistry, {
      description:
        "List of traits that this attachment has. Empty or null means only filters are used.",
    }),
  })
  .register(z.globalRegistry, {
    description:
      "Attachments describe decks of cards that are attached to other cards. Examples: Joe Diamond's Hunch Deck, Bewitching, Stick to the Plan.",
  });

export type Attachments = z.infer<typeof AttachmentsSchema>;

/* Customizations */

const CustomizationChoice = z.enum([
  "choose_card",
  "choose_trait",
  "remove_slot",
  "choose_skill",
]);

const CustomizationTextChange = z.enum([
  "append",
  "insert",
  "replace",
  "trait",
]);

const CustomizationOptionSchema = z.object({
  card: z.nullish(
    z.object({
      type: z.nullish(z.array(z.string())),
      trait: z.nullish(z.array(z.string())),
    }),
  ),
  choice: z.nullish(CustomizationChoice),
  cost: z.nullish(z.number()),
  deck_limit: z.nullish(z.number()),
  health: z.nullish(z.number()),
  position: z.nullish(z.number()),
  quantity: z.nullish(z.number()),
  real_slot: z.nullish(z.string()),
  real_text: z.nullish(z.string()),
  real_traits: z.nullish(z.string()),
  sanity: z.nullish(z.number()),
  tags: z.nullish(z.array(z.string())),
  text_change: CustomizationTextChange,
  xp: z.number(),
});

export type CustomizationOption = z.infer<typeof CustomizationOptionSchema>;

/* Deck Options */

const AtLeastSchema = z.object({
  factions: z.nullish(z.number()),
  min: z.number(),
  types: z.nullish(z.number()),
  traits: z.nullish(z.number()),
});

const OptionSelectSchema = z.object({
  id: z.string(),
  faction: z.nullish(z.array(z.string())),
  level: z.nullish(
    z.object({
      min: z.number(),
      max: z.number(),
    }),
  ),
  buildql_query: z.nullish(z.string()),
  name: z.string(),
  size: z.nullish(z.number()),
  trait: z.nullish(z.array(z.string())),
  type: z.nullish(z.array(z.string())),
});

export type OptionSelect = z.infer<typeof OptionSelectSchema>;

const DeckOptionSchema = z.object({
  atleast: z.nullish(AtLeastSchema),
  base_level: z.nullish(z.object({ min: z.number(), max: z.number() })),
  buildql_query: z.nullish(z.string()),
  deck_size_select: z.nullish(z.union([z.string(), z.array(z.string())])),
  error: z.nullish(z.string()),
  faction_select: z.nullish(z.array(z.string())),
  faction: z.nullish(z.array(z.string())),
  id: z.nullish(z.string()),
  level: z.nullish(z.object({ min: z.number(), max: z.number() })),
  limit: z.nullish(z.number()),
  name: z.nullish(z.string()),
  not: z.nullish(z.boolean()),
  option_select: z.nullish(z.array(OptionSelectSchema)),
  permanent: z.nullish(z.boolean()),
  slot: z.nullish(z.array(z.string())),
  tag: z.nullish(z.array(z.string())),
  text_exact: z.nullish(z.array(z.string())),
  text: z.nullish(z.array(z.string())),
  trait: z.nullish(z.array(z.string())),
  type: z.nullish(z.array(z.string())),
  uses: z.nullish(z.array(z.string())),
  virtual: z.nullish(z.boolean()),
});

export type DeckOption = z.infer<typeof DeckOptionSchema>;

export type DeckOptionSelectType = "deckSize" | "faction" | "option";

/**
 * ArkhamDB JSON data schema.
 */

const Faction = z.enum(FACTION_ORDER);

export const JsonDataCardSchema = z.object({
  abbreviation: z.nullish(z.string()),
  alternate_of: z.nullish(z.string()),
  attachments: z.nullish(AttachmentsSchema),
  back_flavor: z.nullish(z.string()),
  back_illustrator: z.nullish(z.string()),
  back_link: z.nullish(z.string()),
  back_name: z.nullish(z.string()),
  back_subname: z.nullish(z.string()),
  back_text: z.nullish(z.string()),
  back_traits: z.nullish(z.string()),
  back_type: z.nullish(z.string()),
  bonded_count: z.nullish(z.number()),
  bonded_to: z.nullish(z.string()),
  clues: z.nullish(z.number()),
  clues_fixed: z.nullish(z.boolean()),
  code: z.string(),
  cost: z.nullish(z.number()),
  customization_change: z.nullish(z.string()),
  customization_options: z.nullish(z.array(CustomizationOptionSchema)),
  customization_text: z.nullish(z.string()),
  deck_limit: z.nullish(z.number()),
  deck_options: z.nullish(z.array(DeckOptionSchema)),
  deck_requirements: z.nullish(z.string()),
  doom: z.nullish(z.number()),
  doom_per_investigator: z.nullish(z.boolean()),
  double_sided: z.nullish(z.boolean()),
  duplicate_of: z.nullish(z.string()),
  encounter_code: z.nullish(z.string()),
  encounter_position: z.nullish(z.number()),
  enemy_damage: z.nullish(z.number()),
  enemy_evade: z.nullish(z.number()),
  enemy_evade_per_investigator: z.nullish(z.boolean()),
  enemy_fight: z.nullish(z.number()),
  enemy_fight_per_investigator: z.nullish(z.boolean()),
  enemy_horror: z.nullish(z.number()),
  errata_date: z.nullish(z.string()),
  exceptional: z.nullish(z.boolean()),
  exile: z.nullish(z.boolean()),
  faction2_code: z.nullish(Faction),
  faction3_code: z.nullish(Faction),
  faction_code: Faction,
  flavor: z.nullish(z.string()),
  health: z.nullish(z.number()),
  health_per_investigator: z.nullish(z.boolean()),
  hidden: z.nullish(z.boolean()),
  illustrator: z.nullish(z.string()),
  is_unique: z.nullish(z.boolean()),
  myriad: z.nullish(z.boolean()),
  name: z.string(),
  pack_code: z.string(),
  permanent: z.nullish(z.boolean()),
  position: z.number(),
  preview: z.nullish(z.boolean()),
  quantity: z.number(),
  reprint_of: z.nullish(z.string()),
  restrictions: z.nullish(z.string()),
  sanity: z.nullish(z.number()),
  shroud: z.nullish(z.number()),
  shroud_per_investigator: z.nullish(z.boolean()),
  side_deck_options: z.nullish(z.array(DeckOptionSchema)),
  side_deck_requirements: z.nullish(z.string()),
  skill_agility: z.nullish(z.number()),
  skill_combat: z.nullish(z.number()),
  skill_intellect: z.nullish(z.number()),
  skill_wild: z.nullish(z.number()),
  skill_willpower: z.nullish(z.number()),
  slot: z.nullish(z.string()),
  stage: z.nullish(z.number()),
  starts_in_hand: z.nullish(z.boolean()),
  starts_in_play: z.nullish(z.boolean()),
  sticky_mulligan: z.nullish(z.boolean()),
  subname: z.nullish(z.string()),
  subtype_code: z.nullish(z.enum(["basicweakness", "weakness"])),
  taboo_set_id: z.nullish(z.number()),
  taboo_text_change: z.nullish(z.string()),
  taboo_xp: z.nullish(z.number()),
  tags: z.nullish(z.string()),
  text: z.nullish(z.string()),
  traits: z.nullish(z.string()),
  type_code: z.enum(PLAYER_TYPE_ORDER),
  vengeance: z.nullish(z.number()),
  victory: z.nullish(z.number()),
  xp: z.nullish(z.number()),
});

export type JsonDataCard = z.infer<typeof JsonDataCardSchema>;

/**
 * Arkham Cards API schema.
 */

const ApiDeckRequirementsSchema = z.object({
  card: z.record(z.string(), z.record(z.string(), z.string())),
  random: z.array(z.object({ value: z.string(), target: z.string() })),
  size: z.number(),
});

const ApiRestrictionsSchema = z.object({
  faction: z.nullish(z.array(z.string())),
  investigator: z.nullish(z.record(z.string(), z.string())),
  trait: z.nullish(z.array(z.string())),
});

export type ApiRestrictions = z.infer<typeof ApiRestrictionsSchema>;
export type ApiDeckRequirements = z.infer<typeof ApiDeckRequirementsSchema>;

export const ApiCardSchema = z.extend(
  z.omit(JsonDataCardSchema, {
    alternate_of: true,
    back_link: true,
    deck_requirements: true,
    duplicate_of: true,
    restrictions: true,
    side_deck_requirements: true,
    tags: true,
  }),
  {
    alt_art_investigator: z.nullish(z.boolean()),
    alternate_of_code: z.nullish(z.string()),
    back_link_id: z.nullish(z.string()),
    deck_requirements: z.nullish(ApiDeckRequirementsSchema),
    duplicate_of_code: z.nullish(z.string()),
    id: z.string(),
    locale: z.nullish(z.string()),
    preview: z.nullish(z.boolean()),
    real_back_flavor: z.nullish(z.string()),
    real_back_name: z.nullish(z.string()),
    real_back_subname: z.nullish(z.string()),
    real_back_text: z.nullish(z.string()),
    real_back_traits: z.nullish(z.string()),
    real_customization_change: z.nullish(z.string()),
    real_customization_text: z.nullish(z.string()),
    real_flavor: z.nullish(z.string()),
    real_name: z.string(),
    real_slot: z.nullish(z.string()),
    real_subname: z.nullish(z.string()),
    real_taboo_text_change: z.nullish(z.string()),
    real_text: z.nullish(z.string()),
    real_traits: z.nullish(z.string()),
    restrictions: z.nullish(ApiRestrictionsSchema),
    side_deck_requirements: z.nullish(ApiDeckRequirementsSchema),
    tags: z.nullish(z.array(z.string())),
  },
);

export type ApiCard = z.infer<typeof ApiCardSchema>;

/**
 * Card as defined in fan-made content.
 */

const CardPoolExtensionSchema = z.object({
  type: z.enum(["card"]),
  selections: z.optional(z.array(z.string())),
});

const CustomBehaviorSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("investigator_traits"),
    values: z.union([z.array(z.string()), z.literal("trait_choice")]),
  }),
]);

export const AdditionalAttributes = {
  back_image_url: z.nullish(z.url()),
  back_thumbnail_url: z.nullish(z.url()),
  card_pool_extension: z.optional(CardPoolExtensionSchema),
  custom_behavior: z.optional(CustomBehaviorSchema),
  image_url: z.nullish(z.url()),
  thumbnail_url: z.nullish(z.url()),
};

/**
 * Card as used by the application.
 */

const CardRuntimeAttributes = {
  /* indicates the amount of xp spent on customizations for a card. only relevant in deckbuilder mode. */
  customization_xp: z.nullish(z.number()),
  /* chapter inferred from the card's pack. */
  chapter: z.nullish(z.number()),
  /** marks fan-made cards */
  official: z.nullish(z.boolean()),
  /* copy of card attributes, can be changed by customizable or taboos */
  original: z.nullish(z.partial(ApiCardSchema)),
  /* indicates whether a card is part of a parallel investigator pack. */
  parallel: z.nullish(z.boolean()),
};

export const CardSchema = z.extend(ApiCardSchema, {
  ...AdditionalAttributes,
  ...CardRuntimeAttributes,
});

export type Card = z.infer<typeof CardSchema>;
