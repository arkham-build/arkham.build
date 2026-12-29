import {
  type FanMadeCard,
  type FanMadeProject,
  FanMadeProjectSchema,
} from "@arkham-build/shared";
import * as z from "zod/mini";
import en from "zod/v4/locales/en.js";

z.config(en());

export function parseFanMadeProject(data: unknown): FanMadeProject {
  return z.parse(FanMadeProjectSchema, data);
}

export function validateFanMadeProject(project: FanMadeProject): void {
  const errors = [];

  const encounterCodes = new Set(
    project.data.encounter_sets.map((set) => set.code),
  );

  const packCodes = new Set(project.data.packs.map((pack) => pack.code));

  const cards: Record<string, FanMadeCard> = {};
  const backLinks = new Set<string>();
  const signatureCodes: string[] = [];

  for (const card of project.data.cards) {
    // Check that the card references a pack from the project.
    if (!packCodes.has(card.pack_code)) {
      errors.push(
        `Card ${card.code} references unknown pack: ${card.pack_code}`,
      );
    }

    // Check that the card references an encounter set from the project.
    if (card.encounter_code) {
      if (!encounterCodes.has(card.encounter_code)) {
        errors.push(
          `Card ${card.code} references unknown encounter set: ${card.encounter_code}`,
        );
      }
    }

    card.deck_requirements
      ?.split(", ")
      .filter((str) => str.startsWith("card"))
      .forEach((str) => {
        const codes = str.split(":").slice(1);
        signatureCodes.push(...codes);
      });

    cards[card.code] = card;
    if (card.back_link) backLinks.add(card.back_link);
  }

  // Check that signature's level is set to `null`.
  for (const code of signatureCodes) {
    const signature = cards[code];
    if (signature?.subtype_code == null && signature?.xp != null) {
      errors.push(
        `${signature.name} is a signature, but has a non-null level. Make sure that its "Level" is set to "None" and export the project again.`,
      );
    }
  }

  // Check that backs exists and are hidden.
  for (const backLink of backLinks) {
    if (!cards[backLink]) {
      errors.push(
        `Card ${backLink} is referenced as a back_link but does not exist`,
      );
    }

    if (!cards[backLink].hidden) {
      errors.push(
        `Card ${backLink} is referenced as a back_link but is not hidden`,
      );
    }
  }

  if (errors.length) {
    const message = `${project.meta.name} failed validation.\n${errors.join("\n")}`;
    throw new Error(message);
  }
}
