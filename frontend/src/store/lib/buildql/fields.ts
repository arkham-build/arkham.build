import { type Card, countExperience } from "@arkham-build/shared";
import { weakMapMemoize } from "reselect";
import {
  mergeCardTagNames,
  resolveCardTagCardCode,
} from "@/store/lib/card-tags";
import {
  filterCardPool,
  filterInvestigatorAccess,
  filterInvestigatorWeaknessAccess,
  filterTag,
} from "@/store/lib/filtering";
import {
  cardBackType,
  displayAttribute,
  doubleSidedBackCard,
  matchingAttribute,
  isSpecialist,
  splitCommaSeparatedValue,
  splitMultiValue,
  cardLimit,
} from "@/utils/card-utils";
import { displayPackName } from "@/utils/formatting";
import type { LookupTables } from "../lookup-tables.types";
import { lookupTaboo } from "../taboo-inheritance";
import type {
  FieldDescriptor,
  FieldLookup,
  FieldLookupContext,
  FieldType,
} from "./interpreter.types";

interface FieldDefinition {
  aliases?: string[];
  legacyAlias?: string;
  lookup: (onlyBacks: boolean) => FieldLookup;
  name: string;
  type: FieldType;
}

// Labels repeat across thousands of cards. Scope them to the interpreter's
// lookup context and include the language since i18next changes it in place.
const cachedLabel = weakMapMemoize(
  (ctx: FieldLookupContext, _language: string, key: string) => ctx.i18n.t(key),
);

function fieldLabel(ctx: FieldLookupContext, key: string) {
  return cachedLabel(ctx, ctx.i18n.language, key);
}

// Only the investigator and lookup tables determine these rules, not the
// candidate card. Weak keys let old metadata and taboo tables be collected.
const getInvestigatorAccessFilter = weakMapMemoize(
  (investigator: Card, lookupTables: LookupTables) => {
    const access = filterInvestigatorAccess(
      investigator,
      undefined,
      lookupTables,
      {
        customizable: { properties: "all", level: "all" },
      },
    );
    if (!access) return undefined;

    const weakness = filterInvestigatorWeaknessAccess(
      investigator,
      lookupTables,
    );
    return (card: Card) => access(card) || weakness(card);
  },
);

const fieldDefinitions: FieldDefinition[] = [
  {
    aliases: ["ag", "foot"],
    legacyAlias: "a",
    lookup: backResolver((card) => card.skill_agility ?? 0),
    name: "agility",
    type: "number",
  },
  {
    aliases: ["bo"],
    lookup: backResolver(
      (card, { lookupTables }) => !!lookupTables.relations.bonded[card.code],
    ),
    name: "bonded",
    type: "boolean",
  },
  {
    aliases: ["ch"],
    name: "chapter",
    lookup: backResolver((card) => card.chapter ?? 1),
    type: "number",
  },
  {
    aliases: ["cl"],
    lookup: backResolver((card) => card.clues ?? null),
    name: "clues",
    type: "number",
  },
  {
    aliases: ["cb", "fist"],
    legacyAlias: "c",
    lookup: backResolver((card) => card.skill_combat ?? 0),
    name: "combat",
    type: "number",
  },
  {
    aliases: ["co"],
    legacyAlias: "o",
    lookup: backResolver((card) => card.cost ?? null),
    name: "cost",
    type: "number",
  },
  {
    aliases: ["cus"],
    lookup: () => (card) => !!card.customization_options,
    name: "customizable",
    type: "boolean",
  },
  {
    aliases: ["cy"],
    legacyAlias: "y",
    lookup:
      () =>
      (card, { metadata, i18n }) => {
        const pack = metadata.packs[card.pack_code];
        if (!pack) return null;

        const cycle = metadata.cycles[pack.cycle_code];
        if (!cycle) return null;

        return [
          pack.cycle_code,
          displayPackName(cycle),
          ...(i18n.language === "en" ? [] : [cycle.real_name]),
        ];
      },
    name: "cycle",
    type: "string",
  },
  {
    aliases: ["dmg"],
    lookup: backResolver((card) => card.enemy_damage ?? null),
    name: "damage",
    type: "number",
  },
  {
    aliases: ["dl", "limit"],
    lookup: backResolver((card) => cardLimit(card) ?? null),
    name: "deck_limit",
    type: "number",
  },
  {
    aliases: ["do"],
    lookup: backResolver((card) => card.doom ?? null),
    name: "doom",
    type: "number",
  },
  {
    aliases: ["en", "encounter", "set"],
    lookup:
      () =>
      (card, { metadata, i18n }) => {
        if (!card.encounter_code) return null;

        const encounterSet = metadata.encounterSets[card.encounter_code];
        if (!encounterSet) return null;

        return [
          card.encounter_code,
          displayPackName(encounterSet),
          ...(i18n.language === "en" ? [] : [encounterSet.real_name]),
        ];
      },
    name: "encounter_set",
    type: "string",
  },
  {
    lookup: () => (card) => card.errata_date != null,
    name: "errata",
    type: "boolean",
  },
  {
    aliases: ["ev"],
    lookup: backResolver((card) => card.enemy_evade ?? null),
    name: "evade",
    type: "number",
  },
  {
    aliases: ["ex"],
    lookup: backResolver((card) => card.exceptional ?? false),
    name: "exceptional",
    type: "boolean",
  },
  {
    aliases: ["exl"],
    lookup: () => (card) => card.exile ?? false,
    name: "exile",
    type: "boolean",
  },
  {
    aliases: ["cls", "class"],
    legacyAlias: "f",
    lookup: backResolver((card, ctx) => {
      const factions: string[] = [];

      [card.faction_code, card.faction2_code, card.faction3_code].forEach(
        (faction_code) => {
          if (faction_code) {
            factions.push(faction_code);

            if (ctx.i18n.language !== "en") {
              factions.push(fieldLabel(ctx, `common.factions.${faction_code}`));
            }
          }
        },
      );

      return factions;
    }),
    name: "faction",
    type: "string",
  },
  {
    aliases: ["fi"],
    lookup: backResolver((card) => card.enemy_fight ?? null),
    name: "fight",
    type: "number",
  },
  {
    aliases: ["fl"],
    legacyAlias: "v",
    lookup: backResolver((card, { i18n }) =>
      matchingAttribute(card, "flavor", i18n.language),
    ),
    name: "flavor",
    type: "text",
  },
  {
    aliases: ["hu"],
    lookup: backResolver((card, { deck, lookupTables, metadata }) => {
      const otherLevels = lookupTables.relations.level[card.code];
      if (!otherLevels) return false;

      const accessFilter = deck
        ? filterInvestigatorAccess(
            deck.investigatorBack.card,
            undefined,
            lookupTables,
            {
              customizable: { properties: "all", level: "all" },
              investigatorFront: deck.investigatorFront.card,
              selections: deck.selections,
            },
          )
        : undefined;
      const cardPoolFilter = filterCardPool(
        deck?.cardPool,
        metadata,
        lookupTables,
      );

      return Object.keys(otherLevels).some((otherCode) => {
        const otherCard = metadata.cards[otherCode];
        if (!otherCard) return false;

        const cardXp = countExperience(card, 1);
        const otherCardXp = countExperience(otherCard, 1);

        if (otherCardXp <= cardXp) return false;
        if (deck && !accessFilter?.(otherCard)) return false;
        return !cardPoolFilter || cardPoolFilter(otherCard);
      });
    }),
    name: "has_upgrade",
    type: "boolean",
  },
  {
    aliases: ["hd"],
    lookup: backResolver((card) => filterTag("hd", true)(card)),
    name: "heals_damage",
    type: "boolean",
  },
  {
    aliases: ["hh"],
    lookup: backResolver((card) => filterTag("hh", true)(card)),
    name: "heals_horror",
    type: "boolean",
  },
  {
    aliases: ["hp"],
    legacyAlias: "h",
    lookup: backResolver((card) => card.health ?? null),
    name: "health",
    type: "number",
  },
  {
    aliases: ["ho"],
    lookup: backResolver((card) => card.enemy_horror ?? null),
    name: "horror",
    type: "number",
  },
  {
    aliases: ["code"],
    lookup: backResolver((card) => card.code),
    name: "id",
    type: "string",
  },
  {
    aliases: ["il", "illu"],
    legacyAlias: "l",
    lookup: backResolver((card) => card.illustrator ?? null),
    name: "illustrator",
    type: "string",
  },
  {
    aliases: ["in", "int", "book"],
    legacyAlias: "i",
    lookup: backResolver((card) => card.skill_intellect ?? 0),
    name: "intellect",
    type: "number",
  },
  {
    aliases: ["ia"],
    legacyAlias: "do",
    lookup: () => (card, ctx, comparison) => {
      const fieldValue = comparison?.otherValue;
      if (!fieldValue || typeof fieldValue !== "string") return false;

      const investigator = ctx.metadata.cards[fieldValue];
      if (investigator?.type_code !== "investigator") return false;
      if (card.code === investigator.code) return fieldValue;

      const accessFilter = getInvestigatorAccessFilter(
        investigator,
        ctx.lookupTables,
      );
      if (!accessFilter) return false;

      return accessFilter(card) ? fieldValue : null;
    },
    name: "investigator_access",
    type: "string",
  },
  {
    lookup: () => (card, ctx) => {
      if (!ctx.deck) return null;
      return ctx.deck.slots[card.code] ?? 0;
    },
    name: "in_deck",
    type: "number",
  },
  {
    lookup: () => (card, ctx) => {
      if (!ctx.deck) return null;
      return ctx.deck.sideSlots?.[card.code] ?? 0;
    },
    name: "in_side_deck",
    type: "number",
  },
  {
    aliases: ["fav"],
    lookup:
      () =>
      (card, { cardTags, lookupTables, metadata }) => {
        const canonicalCode = resolveCardTagCardCode(
          metadata,
          lookupTables.relations.fronts,
          card.code,
        );

        return cardTags.favorites?.[canonicalCode] ?? false;
      },
    name: "favorite",
    type: "boolean",
  },
  {
    aliases: ["iu"],
    lookup: backResolver((card, { deck, lookupTables, metadata }) => {
      const otherLevels = lookupTables.relations.level[card.code];
      if (!otherLevels) return false;

      const accessFilter = deck
        ? filterInvestigatorAccess(
            deck.investigatorBack.card,
            undefined,
            lookupTables,
            {
              customizable: { properties: "all", level: "all" },
              investigatorFront: deck.investigatorFront.card,
              selections: deck.selections,
            },
          )
        : undefined;

      return Object.keys(otherLevels).some((otherCode) => {
        const otherCard = metadata.cards[otherCode];
        if (!otherCard || (otherCard.xp ?? 0) >= (card.xp ?? 0)) return false;
        return !deck || accessFilter?.(otherCard);
      });
    }),
    name: "is_upgrade",
    type: "boolean",
  },
  {
    aliases: ["lvl"],
    legacyAlias: "p",
    lookup: backResolver((card) => card.xp ?? null),
    name: "level",
    type: "number",
  },
  {
    aliases: ["mu", "multi"],
    lookup: backResolver(
      (card) => !!(card.faction2_code || card.faction3_code),
    ),
    name: "multiclass",
    type: "boolean",
  },
  {
    aliases: ["my"],
    lookup: () => (card) => card.myriad ?? false,
    name: "myriad",
    type: "boolean",
  },
  {
    aliases: ["na"],
    lookup: backResolver((card, { i18n }) => {
      const name = matchingAttribute(card, "name", i18n.language);
      const abbreviations = splitCommaSeparatedValue(card.abbreviation);
      return abbreviations.length ? [name, ...abbreviations].flat() : name;
    }),
    name: "name",
    type: "string",
  },
  {
    aliases: ["pa"],
    legacyAlias: "e",
    lookup:
      () =>
      (card, { metadata, i18n }) => {
        const pack = metadata.packs[card.pack_code];
        if (!pack) return null;

        return [
          card.pack_code,
          displayPackName(pack),
          ...(i18n.language === "en" ? [] : [pack.real_name]),
        ];
      },
    name: "pack",
    type: "string",
  },
  {
    aliases: ["pe", "perm"],
    lookup: backResolver((card) => card.permanent ?? false),
    name: "permanent",
    type: "boolean",
  },
  {
    aliases: ["qt", "qty"],
    lookup: backResolver((card) => card.quantity ?? null),
    name: "quantity",
    type: "number",
  },
  {
    aliases: ["rt"],
    lookup: () => (card) => cardBackType(card) ?? null,
    name: "reverse_type",
    type: "string",
  },
  {
    aliases: ["sa"],
    legacyAlias: "s",
    lookup: backResolver((card) => card.sanity ?? null),
    name: "sanity",
    type: "number",
  },
  {
    aliases: ["sh"],
    lookup: backResolver((card) => card.shroud ?? null),
    name: "shroud",
    type: "number",
  },
  {
    aliases: ["sl"],
    legacyAlias: "z",
    lookup: backResolver((card, ctx) => {
      const value = card.real_slot;
      if (value == null) return null;

      const slots = splitMultiValue(value);

      if (ctx.i18n.language === "en") return slots;

      return [
        ...slots,
        ...slots.map((s) => fieldLabel(ctx, `common.slot.${s.toLowerCase()}`)),
      ];
    }),
    name: "slot",
    type: "string",
  },
  {
    aliases: ["sp"],
    lookup: backResolver((card) => isSpecialist(card)),
    name: "specialist",
    type: "boolean",
  },
  {
    aliases: ["sg"],
    name: "stage",
    lookup: backResolver((card) => card.stage ?? null),
    type: "number",
  },
  {
    aliases: ["sn"],
    lookup: backResolver((card, { i18n }) =>
      matchingAttribute(card, "subname", i18n.language),
    ),
    name: "subname",
    type: "string",
  },
  {
    aliases: ["st"],
    legacyAlias: "b",
    lookup: backResolver((card, ctx) => {
      if (!card.subtype_code) return null;
      if (ctx.i18n.language === "en") return card.subtype_code;
      return [
        card.subtype_code,
        fieldLabel(ctx, `common.subtype.${card.subtype_code}`),
      ];
    }),
    name: "subtype",
    type: "string",
  },
  {
    lookup:
      () =>
      (card, { cardTags, deckCardTags, lookupTables, metadata }) => {
        const canonicalCode = resolveCardTagCardCode(
          metadata,
          lookupTables.relations.fronts,
          card.code,
        );

        const tagNames = mergeCardTagNames(
          deckCardTags?.[canonicalCode],
          cardTags.cardTags[canonicalCode],
        );

        return tagNames.length ? tagNames : null;
      },
    name: "tag",
    type: "string",
  },
  {
    aliases: ["ts"],
    lookup:
      () =>
      (card, { metadata }) => {
        const tabooSetNames = Object.values(metadata.tabooSets)
          .filter((tabooSet) =>
            Boolean(lookupTaboo(metadata, card.code, tabooSet.id)),
          )
          .map((tabooSet) => tabooSet.name);

        return tabooSetNames.length ? tabooSetNames : null;
      },
    name: "taboo_set",
    type: "string",
  },
  {
    aliases: ["txt"],
    legacyAlias: "x",
    lookup: backResolver((card, { i18n }) =>
      matchingAttribute(card, "text", i18n.language),
    ),
    name: "text",
    type: "text",
  },
  {
    aliases: ["tr"],
    legacyAlias: "k",
    lookup: backResolver((card, ctx) => {
      const value = displayAttribute(card, "traits");
      if (value == null) return null;

      const traits = splitMultiValue(value);
      if (ctx.i18n.language === "en") return traits;

      return [
        ...traits,
        ...splitMultiValue(card.real_traits),
        ...traits.map((trait) => fieldLabel(ctx, `common.traits.${trait}`)),
      ];
    }),
    name: "trait",
    type: "string",
  },
  {
    aliases: ["ty"],
    legacyAlias: "t",
    lookup: backResolver((card, ctx) => {
      if (ctx.i18n.language === "en") return card.type_code;
      return [card.type_code, fieldLabel(ctx, `common.type.${card.type_code}`)];
    }),
    name: "type",
    type: "string",
  },
  {
    aliases: ["un"],
    legacyAlias: "u",
    lookup: backResolver((card) => card.is_unique ?? false),
    name: "unique",
    type: "boolean",
  },
  {
    aliases: ["ve"],
    lookup: backResolver((card) => card.vengeance ?? null),
    name: "vengeance",
    type: "number",
  },
  {
    aliases: ["vp"],
    legacyAlias: "j",
    lookup: backResolver((card) => card.victory ?? null),
    name: "victory",
    type: "number",
  },
  {
    aliases: ["wd"],
    legacyAlias: "d",
    lookup: backResolver((card) => card.skill_wild ?? 0),
    name: "wild",
    type: "number",
  },
  {
    aliases: ["wp", "will", "brain"],
    legacyAlias: "w",
    lookup: backResolver((card) => card.skill_willpower ?? 0),
    name: "willpower",
    type: "number",
  },
  {
    lookup: backResolver((card) => {
      if (card.xp == null) return null;
      return countExperience(card, 1);
    }),
    name: "xp",
    type: "number",
  },
];

function backResolver(resolver: FieldLookup) {
  return (onlyReturnBackAttr = false) => {
    return (card: Card, ctx: FieldLookupContext) => {
      const returnBackAttr = onlyReturnBackAttr || ctx.matchSide === "back";
      if (!returnBackAttr) return resolver(card, ctx);

      let back: Card | undefined;
      if (card.double_sided) {
        back = doubleSidedBackCard(card, ctx.i18n.t) as Card;
      } else if (card.back_link_id) {
        back = ctx.metadata.cards[card.back_link_id];
      }

      return resolver(back ?? ({} as Card), ctx);
    };
  };
}

function buildAllFields(): Record<string, FieldDescriptor> {
  const map: Record<string, FieldDescriptor> = {};

  for (const field of fieldDefinitions) {
    const descriptor: FieldDescriptor = {
      lookup: field.lookup(false),
      type: field.type,
    };

    map[field.name] = descriptor;

    const backField = {
      lookup: field.lookup(true),
      type: field.type,
    };

    map[`back:${field.name}`] = backField;

    if (field.aliases) {
      for (const alias of field.aliases) {
        map[alias] = descriptor;
        map[`back:${alias}`] = backField;
      }
    }

    if (field.legacyAlias) {
      map[field.legacyAlias] = descriptor;
    }
  }

  return map;
}

export const fields = buildAllFields();

// console.log(
//   Object.values(fieldDefinitions).map(f => ({
//     name: f.name,
//     type: f.type,
//     aliases: f.aliases,
//     legacyAlias: f.legacyAlias,
//   })
// ));
