import type {
  Deck,
  DeckFanMadeContent,
  EncounterSet,
  FanMadeProject,
} from "@arkham-build/shared";
import {
  cardToApiFormat,
  cycleToApiFormat,
  packToApiFormat,
} from "@/utils/arkhamdb-json-format";
import type { StoreState } from "../slices";
import type { Metadata } from "../slices/metadata.types";
import { decodeDeckMeta } from "./deck-meta";

export function cloneMetadata(metadata: StoreState["metadata"]) {
  return {
    ...metadata,
    campaigns: { ...metadata.campaigns },
    cards: { ...metadata.cards },
    encounterSets: { ...metadata.encounterSets },
    packs: { ...metadata.packs },
    cycles: { ...metadata.cycles },
    scenarios: { ...metadata.scenarios },
  };
}

export function addProjectToMetadata(meta: Metadata, project: FanMadeProject) {
  const encounterSets = project.data.encounter_sets.reduce(
    (acc, encounterSet) => {
      acc[encounterSet.code] = {
        ...encounterSet,
        official: false,
        pack_code: "",
        position: null,
        real_name: encounterSet.name,
      };
      return acc;
    },
    {} as Record<string, EncounterSet>,
  );

  if (!meta.cycles[project.meta.code]) {
    meta.cycles[project.meta.code] = cycleToApiFormat({
      code: project.meta.code,
      name: project.meta.name,
      position: 999,
      official: false,
    });
  }

  for (const pack of project.data.packs) {
    if (!meta.packs[pack.code]) {
      meta.packs[pack.code] = packToApiFormat({
        ...pack,
        cycle_code: project.meta.code,
        official: false,
        position: pack.position ?? 1,
      });
    }
  }

  for (const card of project.data.cards) {
    if (card.encounter_code) {
      const encounterSet = encounterSets[card.encounter_code];

      if (encounterSet) {
        if (
          !card.hidden &&
          card.position < (encounterSet.position ?? Number.MAX_SAFE_INTEGER)
        ) {
          encounterSet.position = card.position;
        }

        if (!encounterSet.pack_code) {
          encounterSet.pack_code = card.pack_code;
        }
      }
    }

    if (!meta.cards[card.code]) {
      meta.cards[card.code] = cardToApiFormat({ ...card, official: false });
    }
  }

  for (const encounterSet of Object.values(encounterSets)) {
    if (encounterSet.pack_code && !meta.encounterSets[encounterSet.code]) {
      meta.encounterSets[encounterSet.code] = encounterSet;
    }
  }
}

export function buildCacheFromDecks(decks: Deck[]) {
  return decks.reduce(
    (acc, deck) => {
      const meta = decodeDeckMeta(deck);

      const content = meta.fan_made_content;

      if (!content) return acc;

      if (content.cards) {
        for (const key of Object.keys(content.cards)) {
          acc.cards[key] = content.cards[key];
        }
      }

      if (content.cycles) {
        for (const key of Object.keys(content.cycles)) {
          acc.cycles[key] = content.cycles[key];
        }
      }

      if (content.packs) {
        for (const key of Object.keys(content.packs || {})) {
          acc.packs[key] = content.packs[key];
        }
      }

      if (content.encounter_sets) {
        for (const key of Object.keys(content.encounter_sets)) {
          acc.encounter_sets[key] = content.encounter_sets[key];
        }
      }

      return acc;
    },
    {
      cards: {},
      cycles: {},
      packs: {},
      encounter_sets: {},
    } as DeckFanMadeContent,
  );
}
