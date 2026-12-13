/* oxlint-disable typescript/no-explicit-any -- test code */

import {
  CARD_TAG_FAVORITE_ID,
  type Card,
  type Collection,
} from "@arkham-build/shared";
import { beforeAll, describe, expect, it } from "vitest";
import type { StoreApi } from "zustand";
import { getMockStore } from "@/test/get-mock-store";
import {
  selectLookupTables,
  selectStaticBuildQlInterpreter,
} from "../selectors/shared";
import type { StoreState } from "../slices";
import type {
  AssetFilter,
  CostFilter,
  LevelFilter,
  SkillIconsFilter,
} from "../slices/lists.types";
import { applyTaboo } from "./card-edits";
import { getCardTagFilterCode } from "./card-tags";
import type { InvestigatorAccessConfig } from "./filtering";
import {
  filterActions,
  filterAssets,
  filterCardTags,
  filterCost,
  filterFactions,
  filterInvestigatorAccess,
  filterInvestigatorWeaknessAccess,
  filterLevel,
  filterOwnership,
  filterSkillIcons,
  filterTagFallback,
  makeOptionFilter,
} from "./filtering";
import type { ResolvedDeck } from "./types";

describe("filter: investigator access", () => {
  let store: StoreApi<StoreState>;

  function applyFilter(
    state: StoreState,
    code: string,
    target: string,
    config?: InvestigatorAccessConfig,
  ) {
    const buildQlInterpreter = selectStaticBuildQlInterpreter(state);
    const lookupTables = selectLookupTables(state);

    return filterInvestigatorAccess(
      state.metadata.cards[code],
      buildQlInterpreter,
      lookupTables,
      config,
    )?.(state.metadata.cards[target]);
  }

  beforeAll(async () => {
    store = await getMockStore();
  });

  describe("general", () => {
    it("checks access to the investigator's signature cards", () => {
      const state = store.getState();
      expect(applyFilter(state, "01001", "01006")).toBeTruthy(); // signature.
      expect(applyFilter(state, "01001", "98005")).toBeTruthy(); // replacement.
      expect(applyFilter(state, "01001", "90030")).toBeTruthy(); // advanced.
      expect(applyFilter(state, "01001", "90025")).toBeFalsy(); // parallel.
      expect(applyFilter(state, "01001", "01506")).toBeTruthy(); // revised core.
    });

    it("returns false for other investigator's signature cards", () => {
      const state = store.getState();
      expect(applyFilter(state, "01001", "01014")).toBeFalsy();
    });

    it("returns true for neutral cards of any level", () => {
      const state = store.getState();
      expect(applyFilter(state, "01001", "01093")).toBeTruthy();
      expect(applyFilter(state, "01001", "03315")).toBeTruthy();
    });
  });

  describe.each([
    {
      investigator: "Roland Banks",
      baseCode: "01001",
      parallelCode: "90024",
      cardCode: "90025",
    },
    {
      investigator: "Wendy Adams",
      baseCode: "01005",
      parallelCode: "90037",
      cardCode: "90038",
    },
  ])(
    "parallel signature access: $investigator",
    ({ baseCode, parallelCode, cardCode }) => {
      it.each([
        ["base", "base", false],
        ["base", "parallel", true],
        ["parallel", "base", false],
        ["parallel", "parallel", true],
        ["base", undefined, false],
        ["parallel", undefined, true],
      ] as const)(
        "checks access with a %s back and %s front",
        (back, front, expected) => {
          const state = store.getState();
          const codes = { base: baseCode, parallel: parallelCode };
          const config = front
            ? { investigatorFront: state.metadata.cards[codes[front]] }
            : undefined;

          expect(applyFilter(state, codes[back], cardCode, config)).toBe(
            expected,
          );
        },
      );
    },
  );

  describe("card restrictions", () => {
    it("handles case: trait restrictions", () => {
      const state = store.getState();
      expect(applyFilter(state, "06002", "11099")).toBeTruthy();
      expect(applyFilter(state, "01001", "11099")).toBeFalsy();
    });

    it("handles case: faction-restricted basic weaknesses", () => {
      const state = store.getState();
      expect(applyFilter(state, "01001", "09124")).toBeTruthy();
      expect(applyFilter(state, "01001", "09128")).toBeFalsy();
    });
  });

  describe("class <> level filters", () => {
    it("returns true if class and level match", () => {
      const state = store.getState();
      expect(applyFilter(state, "01004", "09082")).toBeTruthy();
      expect(applyFilter(state, "01004", "60430")).toBeTruthy();
      expect(applyFilter(state, "01004", "60505")).toBeTruthy();
      expect(applyFilter(state, "01004", "60522")).toBeTruthy();
    });

    it("returns false if level outside range", () => {
      const state = store.getState();
      expect(applyFilter(state, "01004", "08080")).toBeFalsy();
    });

    it("returns false if class is different", () => {
      const state = store.getState();
      expect(applyFilter(state, "01004", "03234")).toBeFalsy();
      expect(applyFilter(state, "01004", "08033")).toBeFalsy();
      expect(applyFilter(state, "01004", "01016")).toBeFalsy();
    });

    it("returns true if multiclass contains class", () => {
      const state = store.getState();
      expect(applyFilter(state, "01004", "08093")).toBeTruthy();
      expect(applyFilter(state, "01004", "08124")).toBeTruthy();
    });

    it("returns false if multiclass does not grant access", () => {
      const state = store.getState();
      expect(applyFilter(state, "01004", "08087")).toBeFalsy();
      expect(applyFilter(state, "01004", "08097")).toBeFalsy();
    });

    it("correctly handles case where access comprises multiple factions", () => {
      const state = store.getState();
      expect(applyFilter(state, "03006", "08067")).toBeTruthy();
      expect(applyFilter(state, "03006", "06237")).toBeTruthy();
      expect(applyFilter(state, "03006", "08080")).toBeTruthy();
      expect(applyFilter(state, "03006", "03309")).toBeTruthy();
      expect(applyFilter(state, "03006", "09117")).toBeTruthy();
      expect(applyFilter(state, "03006", "53004")).toBeFalsy();
      expect(applyFilter(state, "03006", "09096")).toBeFalsy();
      expect(applyFilter(state, "03006", "60529")).toBeFalsy();
      expect(applyFilter(state, "03006", "60331")).toBeFalsy();
      expect(applyFilter(state, "03006", "04229")).toBeFalsy();
    });
  });

  describe("uses filters", () => {
    it("returns true if card uses() the target resource", () => {
      const state = store.getState();
      expect(applyFilter(state, "03004", "03266")).toBeTruthy();
    });

    it("returns false if card uses a different resource", () => {
      const state = store.getState();
      expect(applyFilter(state, "03004", "60209")).toBeFalsy();
    });
  });

  describe("parley filter", () => {
    it("returns true if the card has the parley keyword printed", () => {
      const state = store.getState();
      expect(applyFilter(state, "10009", "10091")).toBeTruthy();
      expect(applyFilter(state, "10009", "09052")).toBeTruthy();
      expect(applyFilter(state, "10009", "09081")).toBeTruthy();
    });

    it("returns true for cards that have parley printed elsewhere", () => {
      const state = store.getState();
      expect(applyFilter(state, "10009", "09101")).toBeTruthy();
    });

    it("returns false for cards that have a different action keyword", () => {
      const state = store.getState();
      expect(applyFilter(state, "10009", "60114")).toBeFalsy();
    });
  });

  describe("trait filters", () => {
    it("returns true trait matches", () => {
      const state = store.getState();
      expect(applyFilter(state, "03004", "05316")).toBeTruthy();
    });

    it("returns false if trait matches, but level too high", () => {
      const state = store.getState();
      expect(applyFilter(state, "03004", "54004")).toBeFalsy();
    });

    it("correctly handles multi-trait access", () => {
      const state = store.getState();
      expect(applyFilter(state, "10015", "06157")).toBeTruthy();
      expect(applyFilter(state, "10015", "60325")).toBeTruthy();
      expect(applyFilter(state, "10015", "07153")).toBeTruthy();
    });

    it("returns true if a customizable option adds access via a trait", () => {
      const state = store.getState();
      expect(
        applyFilter(state, "04002", "09022", {
          customizable: {
            properties: "all",
            level: "actual",
          },
        }),
      ).toBeTruthy();
    });

    it("returns false if customizable access is ignored", () => {
      const state = store.getState();
      expect(
        applyFilter(state, "04002", "09022", {
          customizable: {
            properties: "actual",
            level: "actual",
          },
        }),
      ).toBeFalsy();
    });
  });

  describe("type filters", () => {
    it("returns true if trait + type combination matches", () => {
      const state = store.getState();
      expect(applyFilter(state, "07002", "08024")).toBeTruthy();
    });
  });

  describe("faction selection filters", () => {
    it("returns false if faction is not among choosable options", () => {
      const state = store.getState();
      expect(applyFilter(state, "09001", "04268")).toBeFalsy();
    });

    it("returns true if no faction is specified and faction is among options", () => {
      const state = store.getState();
      expect(applyFilter(state, "09001", "03156")).toBeTruthy();
      expect(applyFilter(state, "09001", "60420")).toBeTruthy();
      expect(applyFilter(state, "09001", "09052")).toBeTruthy();
      expect(applyFilter(state, "09001", "08050")).toBeFalsy();
    });

    it("returns true if faction is specified and matches chosen option", () => {
      const state = store.getState();

      const config = {
        selections: {
          faction_selected: { value: "seeker" },
        },
      } as any;

      expect(applyFilter(state, "06003", "01036", config)).toBeTruthy();
    });

    it("returns false if faction is specified and card maps to option not chosen", () => {
      const state = store.getState();

      const config = {
        selections: {
          faction_selected: { value: "seeker" },
        },
      } as any;

      expect(applyFilter(state, "06003", "03156", config)).toBeFalsy();
      expect(applyFilter(state, "06003", "52002", config)).toBeFalsy();
    });

    it("returns true if faction is specified and is among chosen options", () => {
      const state = store.getState();

      const config = {
        selections: {
          faction_1: { value: "survivor" },
          faction_2: { value: "mystic" },
        },
      } as any;

      expect(applyFilter(state, "09018", "03156", config)).toBeTruthy();
      expect(applyFilter(state, "09018", "60420", config)).toBeTruthy();
    });

    it("returns false if faction is specified and card maps to option not among chosen options", () => {
      const state = store.getState();

      const config = {
        selections: {
          faction_1: { value: "survivor" },
          faction_2: { value: "mystic" },
        },
      } as any;

      expect(applyFilter(state, "09018", "09052", config)).toBeFalsy();
      expect(applyFilter(state, "09018", "09022", config)).toBeFalsy();
      expect(applyFilter(state, "09018", "07025", config)).toBeFalsy();
    });
  });

  describe("negation", () => {
    it("returns false if a card is negated by a trait limit", () => {
      const state = store.getState();
      expect(applyFilter(state, "05003", "07025")).toBeFalsy();
    });

    it("returns false if a card is negated by a permanent clause", () => {
      const state = store.getState();
      expect(applyFilter(state, "89001", "08031")).toBeFalsy();
    });

    it("handles 'not unless' clauses", () => {
      const state = store.getState();
      expect(applyFilter(state, "90078", "10075")).toBeTruthy();
      expect(applyFilter(state, "90078", "07273")).toBeTruthy();
      expect(applyFilter(state, "90078", "07272")).toBeFalsy();
      expect(applyFilter(state, "90078", "10130")).toBeFalsy();
    });
  });

  describe("tag-based access", () => {
    it("returns true if tag matches card access rules", () => {
      const state = store.getState();
      expect(applyFilter(state, "05001", "08044")).toBeTruthy();
      expect(applyFilter(state, "09004", "08068")).toBeTruthy();
      expect(applyFilter(state, "10009", "10114")).toBeTruthy();
      expect(applyFilter(state, "90081", "07026")).toBeTruthy();
    });

    it("returns false if tag does not match card access rules", () => {
      const state = store.getState();
      expect(applyFilter(state, "05001", "07026")).toBeFalsy();
      expect(applyFilter(state, "09004", "10035")).toBeFalsy();
      expect(applyFilter(state, "10009", "05114")).toBeFalsy();
      expect(applyFilter(state, "90081", "10114")).toBeFalsy();
    });

    it("returns true if customizable option adds access", () => {
      const state = store.getState();
      state.metadata.cards["09040"].faction_code = "rogue";
      state.metadata.cards["09040"].xp = 4;
      expect(
        applyFilter(state, "05001", "09040", {
          customizable: {
            properties: "all",
            level: "actual",
          },
        }),
      ).toBeTruthy();

      expect(
        applyFilter(state, "09004", "09040", {
          customizable: {
            properties: "all",
            level: "actual",
          },
        }),
      ).toBeTruthy();
    });

    it("returns false if tag does not match card access rules", () => {
      const state = store.getState();
      expect(applyFilter(state, "05001", "02032")).toBeFalsy();
    });

    it("returns false if customizable option adds access, but is ignored", () => {
      const state = store.getState();
      state.metadata.cards["09040"].faction_code = "rogue";
      state.metadata.cards["09040"].xp = 4;
      expect(
        applyFilter(state, "05001", "09040", {
          customizable: {
            properties: "actual",
            level: "actual",
          },
        }),
      ).toBeFalsy();
      expect(
        applyFilter(state, "09004", "09040", {
          customizable: {
            properties: "actual",
            level: "actual",
          },
        }),
      ).toBeFalsy();
    });
  });

  describe("parallel wendy: option_select", () => {
    it("returns true if card matches any option and no selection is provided", () => {
      const state = store.getState();
      expect(applyFilter(state, "90037", "07192")).toBeTruthy();
      expect(applyFilter(state, "90037", "10104")).toBeTruthy();
      expect(applyFilter(state, "90037", "05194")).toBeTruthy();
    });

    it("handles option selection with multiple traits", () => {
      const state = store.getState();

      const config = {
        selections: {
          option_selected: { value: { id: "both" } },
        },
      } as any;

      expect(applyFilter(state, "90037", "07192", config)).toBeTruthy();
      expect(applyFilter(state, "90037", "10104", config)).toBeTruthy();
      expect(applyFilter(state, "90037", "05194", config)).toBeTruthy();
    });

    it("handles option selection with single traits", () => {
      const state = store.getState();

      const config = {
        selections: {
          option_selected: { value: { id: "blessed" } },
        },
      } as any;

      expect(applyFilter(state, "90037", "07192", config)).toBeTruthy();
      expect(applyFilter(state, "90037", "10104", config)).toBeTruthy();
      expect(applyFilter(state, "90037", "05194", config)).toBeFalsy();
    });

    it("handles other option selection with single traits", () => {
      const state = store.getState();

      const config = {
        selections: {
          option_selected: { value: { id: "cursed" } },
        },
      } as any;

      expect(applyFilter(state, "90037", "07192", config)).toBeFalsy();
      expect(applyFilter(state, "90037", "10104", config)).toBeTruthy();
      expect(applyFilter(state, "90037", "05194", config)).toBeTruthy();
    });
  });

  describe("parallel jim: extra deck", () => {
    it("handles slots mode when investigator has an extra deck", () => {
      const state = store.getState();

      const config = {
        targetDeck: "slots",
      } as any;

      // FIXME: the card should not show up here.
      // expect(applyFilter(state, "90049", "90053", config)).toBeFalsy();
      expect(applyFilter(state, "90049", "01018", config)).toBeFalsy();
      expect(applyFilter(state, "90049", "03266", config)).toBeTruthy();
      expect(applyFilter(state, "90049", "01063", config)).toBeTruthy();
    });

    it("handles extraSlots mode when investigator has an extra deck", () => {
      const state = store.getState();

      const config = {
        targetDeck: "extraSlots",
      } as any;

      expect(applyFilter(state, "90049", "90053", config)).toBeTruthy();
      expect(applyFilter(state, "90049", "01018", config)).toBeTruthy();
      expect(applyFilter(state, "90049", "01063", config)).toBeTruthy();
      expect(applyFilter(state, "90049", "03266", config)).toBeFalsy();
    });

    it("handles both mode when investigator has an extra deck", () => {
      const state = store.getState();

      const config = {
        targetDeck: "both",
      } as any;

      expect(applyFilter(state, "90049", "90053", config)).toBeTruthy();
      expect(applyFilter(state, "90049", "01018", config)).toBeTruthy();
      expect(applyFilter(state, "90049", "01063", config)).toBeTruthy();
      expect(applyFilter(state, "90049", "03266", config)).toBeTruthy();
    });
  });

  describe("additional deck options", () => {
    it("handles an extra deck option", () => {
      const state = store.getState();
      expect(applyFilter(state, "01001", "01047")).toBeFalsy();
      expect(
        applyFilter(state, "01001", "01021", {
          additionalDeckOptions: [
            {
              level: { min: 0, max: 0 },
              limit: 1,
              error: "Too many off-class cards for Versatile.",
            },
          ],
        }),
      ).toBeTruthy();
    });

    it("hides cards from deck options that are turned off", () => {
      const state = store.getState();

      const config = (limitedAccess: Record<string, boolean>) => ({
        additionalDeckOptions: [
          {
            name: "Versatile",
            level: { min: 0, max: 0 },
            limit: 1,
            error: "Too many off-class cards for Versatile.",
          },
        ],
        limitedAccess,
      });

      const withoutVersatile = config({ Versatile: false });
      expect(
        applyFilter(state, "05001", "01039", withoutVersatile),
      ).toBeTruthy();
      expect(
        applyFilter(state, "05001", "01053", withoutVersatile),
      ).toBeFalsy();

      const onlyVersatile = config({ unlimited: false, limited_slots: false });
      expect(applyFilter(state, "05001", "01016", onlyVersatile)).toBeFalsy();
      expect(applyFilter(state, "05001", "01027", onlyVersatile)).toBeFalsy();
      expect(applyFilter(state, "05001", "01053", onlyVersatile)).toBeTruthy();

      const withoutAny = config({ Versatile: false, limited_slots: false });
      expect(applyFilter(state, "05001", "01039", withoutAny)).toBeFalsy();
      expect(applyFilter(state, "05001", "01053", withoutAny)).toBeFalsy();
    });

    it("excludes unlimited access cards when viewing only limited slots", () => {
      const state = store.getState();
      const onlyLimited = { limitedAccess: { unlimited: false } };

      // Dunwich splash (Zoey): excludes Guardian, Neutral, and signature cards.
      expect(applyFilter(state, "02001", "01020", onlyLimited)).toBeFalsy();
      expect(applyFilter(state, "02001", "01088", onlyLimited)).toBeFalsy();
      expect(applyFilter(state, "02001", "02006", onlyLimited)).toBeFalsy();
      expect(applyFilter(state, "02001", "01039", onlyLimited)).toBeTruthy();

      // "Up to X other cards with Y" (Hank Samson): excludes Survivor and Neutral Spirit/Innate cards.
      expect(applyFilter(state, "10015", "09101", onlyLimited)).toBeFalsy();
      expect(applyFilter(state, "10015", "11096", onlyLimited)).toBeFalsy();
      expect(applyFilter(state, "10015", "09028", onlyLimited)).toBeTruthy();

      // Multi-class cards (Finn Edwards): excludes cards covered by unlimited access.
      expect(applyFilter(state, "04003", "05117", onlyLimited)).toBeFalsy();
      expect(applyFilter(state, "04003", "08112", onlyLimited)).toBeFalsy();
      expect(applyFilter(state, "04003", "01073", onlyLimited)).toBeTruthy();

      // Unchecking all access groups hides all cards.
      const noneShown = {
        limitedAccess: { unlimited: false, limited_slots: false },
      };
      expect(applyFilter(state, "02001", "01039", noneShown)).toBeFalsy();
      expect(applyFilter(state, "02001", "01020", noneShown)).toBeFalsy();
    });

    it("handles a 'not' additional deck option", () => {
      const state = store.getState();
      expect(applyFilter(state, "01001", "01021")).toBeTruthy();
      expect(
        applyFilter(state, "01001", "01021", {
          additionalDeckOptions: [
            {
              not: true,
              slot: ["Ally"],
              level: { min: 0, max: 5 },
              error: "You cannot have assets that take up an ally slot.",
              virtual: true,
            },
          ],
        }),
      ).toBeFalsy();
    });

    it("handles an `atleast` deck option", () => {
      const state = store.getState();
      expect(applyFilter(state, "10004", "05038")).toBeFalsy();
      expect(
        applyFilter(state, "10004", "05038", {
          additionalDeckOptions: [
            {
              atleast: { min: 10, types: 1 },
              type: ["skill"],
              virtual: true,
              error: "Deck must have at least 10 skill cards.",
            },
          ],
        }),
      ).toBeFalsy();
    });
  });

  describe("parallel jenny: non-`permanent` talents", () => {
    it("handles non-permanent talents", () => {
      expect(applyFilter(store.getState(), "90084", "07270")).toBeTruthy();
      expect(applyFilter(store.getState(), "90084", "01077")).toBeTruthy();
    });

    it("handles permanent talents", () => {
      // allowed by faction access.
      expect(applyFilter(store.getState(), "90084", "02189")).toBeTruthy();
      expect(applyFilter(store.getState(), "90084", "02157")).toBeTruthy();

      expect(applyFilter(store.getState(), "90084", "03264")).toBeFalsy();
      expect(applyFilter(store.getState(), "90084", "04106")).toBeFalsy();
    });
  });

  describe("trait changes from parallel fronts", () => {
    it("uses parallel front traits for checking trait-based access", () => {
      const state = store.getState();
      const buildQlInterpreter = selectStaticBuildQlInterpreter(state);
      const lookupTables = selectLookupTables(state);

      const wendyAdams = state.metadata.cards["01005"];
      const parallelWendyAdams = state.metadata.cards["90037"];
      const forbiddenSutra = state.metadata.cards["11103"];

      expect(
        filterInvestigatorAccess(
          wendyAdams,
          buildQlInterpreter,
          lookupTables,
        )?.(forbiddenSutra),
      ).toEqual(false);

      const filter = filterInvestigatorAccess(
        wendyAdams,
        buildQlInterpreter,
        lookupTables,
        {
          investigatorFront: parallelWendyAdams,
        },
      );

      expect(filter?.(forbiddenSutra)).toBeTruthy();
      expect(filter?.(state.metadata.cards["10034"])).toEqual(false);
    });
  });
});

describe("filter: level", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  function applyFilter(
    state: StoreState,
    code: string,
    config: LevelFilter,
    investigator?: Card,
  ) {
    const buildQlInterpreter = selectStaticBuildQlInterpreter(state);
    const lookupTables = selectLookupTables(state);

    return filterLevel(config, buildQlInterpreter, lookupTables, {
      investigator,
    })(state.metadata.cards[code]);
  }

  it("handles case: no range", () => {
    const state = store.getState();

    const config = {
      range: undefined,
    };

    expect(applyFilter(state, "60505", config)).toBeTruthy();
    expect(applyFilter(state, "60522", config)).toBeTruthy();
    expect(applyFilter(state, "02005", config)).toBeTruthy(); // investigator
    expect(applyFilter(state, "02014", config)).toBeTruthy(); // signature
    expect(applyFilter(state, "02015", config)).toBeTruthy(); // weakness
  });

  it("handles case: lvl. 0", () => {
    const state = store.getState();

    const config = {
      range: [0, 0] as [number, number],
    };

    expect(applyFilter(state, "60505", config)).toBeTruthy();
    expect(applyFilter(state, "60522", config)).toBeFalsy();
    expect(applyFilter(state, "02005", config)).toBeFalsy(); // investigator
    expect(applyFilter(state, "02014", config)).toBeFalsy(); // signature
    expect(applyFilter(state, "02015", config)).toBeFalsy(); // weakness
  });

  it("handles case: lvl. 0-5", () => {
    const state = store.getState();

    const config = {
      range: [0, 5] as [number, number],
    };

    expect(applyFilter(state, "60505", config)).toBeTruthy();
    expect(applyFilter(state, "60522", config)).toBeTruthy();
    expect(applyFilter(state, "02005", config)).toBeFalsy(); // investigator
    expect(applyFilter(state, "02014", config)).toBeFalsy(); // signature
    expect(applyFilter(state, "02015", config)).toBeFalsy(); // weakness
  });

  it("handles case: lvl. 1-5", () => {
    const state = store.getState();

    const config = {
      range: [1, 5] as [number, number],
    };

    expect(applyFilter(state, "60505", config)).toBeFalsy();
    expect(applyFilter(state, "60522", config)).toBeTruthy();
    expect(applyFilter(state, "02005", config)).toBeFalsy(); // investigator
    expect(applyFilter(state, "02014", config)).toBeFalsy(); // signature
    expect(applyFilter(state, "02015", config)).toBeFalsy(); // weakness
  });

  it("handles case: effective taboo level", () => {
    const state = store.getState();
    const buildQlInterpreter = selectStaticBuildQlInterpreter(state);
    const lookupTables = selectLookupTables(state);

    const signumCrucis = applyTaboo(
      state.metadata.cards["07197"],
      state.metadata,
      10,
    );
    const config: LevelFilter = { range: [0, 0] };

    expect(
      filterLevel(config, buildQlInterpreter, lookupTables)(signumCrucis),
    ).toBeFalsy();
    expect(
      filterLevel(config, buildQlInterpreter, lookupTables, {
        checkEffectiveLevel: true,
      })(signumCrucis),
    ).toBeTruthy();
  });

  it("handles case: customizable access", () => {
    const state = store.getState();

    const investigator = state.metadata.cards["04002"];

    expect(applyFilter(state, "09022", { range: [0, 0] } as any)).toBeTruthy();
    expect(applyFilter(state, "09022", { range: [5, 5] } as any)).toBeTruthy();

    expect(
      applyFilter(state, "09022", { range: [0, 0] } as any, investigator),
    ).toBeTruthy();

    expect(
      applyFilter(state, "09022", { range: [0, 4] } as any, investigator),
    ).toBeTruthy();

    expect(
      applyFilter(state, "09022", { range: [4, 4] } as any, investigator),
    ).toBeTruthy();

    expect(
      applyFilter(state, "09022", { range: [5, 5] } as any, investigator),
    ).toBeFalsy();
  });

  it("handles case: customizable exceeds level", () => {
    const state = store.getState();
    const buildQlInterpreter = selectStaticBuildQlInterpreter(state);
    const lookupTables = selectLookupTables(state);

    expect(
      filterLevel(
        { range: [0, 5] } as any,
        buildQlInterpreter,
        lookupTables,
      )({
        ...state.metadata.cards["09022"],
        xp: 0,
        customization_xp: 12,
      }),
    ).toBeTruthy();
  });
});

describe("filter: cost", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  function applyFilter(state: StoreState, code: string, config: CostFilter) {
    return filterCost(config)(state.metadata.cards[code]);
  }

  it("handles case: no range", () => {
    const state = store.getState();

    const config = {
      range: undefined,
      x: false,
      even: false,
      odd: false,
    };

    expect(applyFilter(state, "07025", config)).toBeTruthy(); // asset (4)
    expect(applyFilter(state, "01040", config)).toBeTruthy(); // asset (0)
    expect(applyFilter(state, "01090", config)).toBeTruthy(); // skill
    expect(applyFilter(state, "02151", config)).toBeTruthy(); // event
    expect(applyFilter(state, "02005", config)).toBeTruthy(); // investigator
    expect(applyFilter(state, "07038", config)).toBeTruthy(); // enemy
  });

  it("handles case: 0+", () => {
    const state = store.getState();

    const config = {
      range: [0, 10] as [number, number],
      x: false,
      even: false,
      odd: false,
    };

    expect(applyFilter(state, "07025", config)).toBeTruthy(); // asset (4)
    expect(applyFilter(state, "01040", config)).toBeTruthy(); // asset (0)
    expect(applyFilter(state, "01090", config)).toBeFalsy(); // skill
    expect(applyFilter(state, "02151", config)).toBeTruthy(); // event
    expect(applyFilter(state, "02005", config)).toBeFalsy(); // investigator
    expect(applyFilter(state, "07038", config)).toBeFalsy(); // enemy
  });

  it("handles case: custom range", () => {
    const state = store.getState();

    const config = {
      range: [4, 10] as [number, number],
      x: false,
      even: false,
      odd: false,
    };

    expect(applyFilter(state, "07025", config)).toBeTruthy(); // asset (4)
    expect(applyFilter(state, "09082", config)).toBeFalsy(); // asset (3)
    expect(applyFilter(state, "01040", config)).toBeFalsy(); // asset (0)
  });

  it("handles case: even", () => {
    const state = store.getState();

    const config = {
      range: undefined,
      x: false,
      even: true,
      odd: false,
    };

    expect(applyFilter(state, "07025", config)).toBeTruthy(); // asset (4)
    expect(applyFilter(state, "09082", config)).toBeFalsy(); // asset (3)
    expect(applyFilter(state, "01040", config)).toBeTruthy(); // asset (0)
  });

  it("handles case: odd", () => {
    const state = store.getState();

    const config = {
      range: undefined,
      x: false,
      even: false,
      odd: true,
    };

    expect(applyFilter(state, "07025", config)).toBeFalsy(); // asset (4)
    expect(applyFilter(state, "09082", config)).toBeTruthy(); // asset (3)
    expect(applyFilter(state, "01040", config)).toBeFalsy(); // asset (0)
  });

  it("handles case: X", () => {
    const state = store.getState();

    const config = {
      range: [0, 10] as [number, number],
      x: true,
      even: false,
      odd: false,
    };

    expect(applyFilter(state, "07268", config)).toBeTruthy(); // X
    expect(applyFilter(state, "07268", { ...config, x: false })).toBeFalsy(); // X
  });
});

describe("filter: assets", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  function applyFilter(state: StoreState, code: string, config: AssetFilter) {
    const fn = filterAssets(config, selectLookupTables(state));
    if (!fn) return true;
    return fn(state.metadata.cards[code]);
  }

  const defaultConfig: AssetFilter = {
    health: undefined,
    sanity: undefined,
    skillBoosts: [],
    slots: [],
    uses: [],
    healthX: false,
  };

  it("handles case: no restrictions", () => {
    const state = store.getState();
    const config = structuredClone(defaultConfig);
    expect(applyFilter(state, "09103", config)).toBeTruthy(); // asset
    expect(applyFilter(state, "01090", config)).toBeTruthy(); // skill
    expect(applyFilter(state, "02151", config)).toBeTruthy(); // event
    expect(applyFilter(state, "02005", config)).toBeTruthy(); // investigator
    expect(applyFilter(state, "07038", config)).toBeTruthy(); // enemy
  });

  it("handles case: complex filter", () => {
    const state = store.getState();
    const config = structuredClone(defaultConfig);
    config.slots = ["Hand"];
    config.uses = ["supplies"];
    config.skillBoosts = ["intellect"];
    expect(applyFilter(state, "05024", config)).toBeTruthy();
    expect(applyFilter(state, "09083", config)).toBeFalsy();
    expect(applyFilter(state, "01087", config)).toBeFalsy();
    expect(applyFilter(state, "01090", config)).toBeFalsy(); // skill
    expect(applyFilter(state, "02151", config)).toBeFalsy(); // event
    expect(applyFilter(state, "02005", config)).toBeFalsy(); // investigator
    expect(applyFilter(state, "07038", config)).toBeFalsy(); // enemy
  });

  it("handles case: health", () => {
    const state = store.getState();
    const config = structuredClone(defaultConfig);
    config.health = [3, 3] as [number, number];
    expect(applyFilter(state, "09103", config)).toBeTruthy();
    expect(applyFilter(state, "09037", config)).toBeFalsy();
  });

  it("handles case: sanity", () => {
    const state = store.getState();
    const config = structuredClone(defaultConfig);
    config.sanity = [3, 3] as [number, number];
    expect(applyFilter(state, "09024", config)).toBeTruthy();
    expect(applyFilter(state, "09037", config)).toBeFalsy();
  });

  it("handles case: health X", () => {
    const state = store.getState();
    const config = structuredClone(defaultConfig);
    config.sanity = [10, 10] as [number, number];
    config.healthX = true;
    expect(applyFilter(state, "07189", config)).toBeTruthy();
    config.healthX = false;
    expect(applyFilter(state, "07189", config)).toBeFalsy();
  });
});

describe("filter: factions", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  function applyFilter(state: StoreState, code: string, config: string[]) {
    return filterFactions(config)(state.metadata.cards[code]);
  }
  it("handles case: multiclass", () => {
    const state = store.getState();
    expect(applyFilter(state, "05116", ["multiclass"])).toBeTruthy();
    expect(applyFilter(state, "05116", ["multiclass", "survivor"])).toBeFalsy();
    expect(applyFilter(state, "05189", ["multiclass"])).toBeFalsy();
    expect(applyFilter(state, "05188", ["multiclass"])).toBeFalsy();
  });
});

describe("filter: actions", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  function applyFilter(state: StoreState, code: string, config: string[]) {
    return filterActions(
      config,
      selectLookupTables(state).actions,
    )(state.metadata.cards[code]);
  }

  it("handles case: no restrictions", () => {
    const state = store.getState();
    const config: string[] = [];
    expect(applyFilter(state, "01040", config)).toBeTruthy(); // asset
    expect(applyFilter(state, "01090", config)).toBeTruthy(); // skill
    expect(applyFilter(state, "02151", config)).toBeTruthy(); // event
    expect(applyFilter(state, "02005", config)).toBeTruthy(); // investigator
    expect(applyFilter(state, "07038", config)).toBeTruthy(); // enemy
  });

  it("handles case: has action", () => {
    const state = store.getState();
    const config: string[] = ["evade"];
    expect(applyFilter(state, "09085", config)).toBeTruthy(); // evade
    expect(applyFilter(state, "07029", config)).toBeTruthy(); // double evade
    expect(applyFilter(state, "05114", config)).toBeFalsy(); // fight
    expect(applyFilter(state, "01090", config)).toBeFalsy(); // skill
    expect(applyFilter(state, "02151", config)).toBeFalsy(); // event
    expect(applyFilter(state, "02005", config)).toBeFalsy(); // investigator
    expect(applyFilter(state, "07038", config)).toBeFalsy(); // enemy
  });
});

describe("filter: skills", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  function applyFilter(
    state: StoreState,
    code: string,
    config: SkillIconsFilter,
  ) {
    return filterSkillIcons(config)(state.metadata.cards[code]);
  }

  const defaultConfig: SkillIconsFilter = {
    willpower: undefined,
    intellect: undefined,
    combat: undefined,
    agility: undefined,
    wild: undefined,
    any: undefined,
  };

  it("handles case: single skill", () => {
    const config = structuredClone(defaultConfig);
    config.intellect = 2;
    expect(applyFilter(store.getState(), "02303", config)).toBeTruthy();
    config.intellect = undefined;
    config.willpower = 2;
    expect(applyFilter(store.getState(), "02303", config)).toBeFalsy();
  });

  it("handles case: multiple skills", () => {
    const config = structuredClone(defaultConfig);
    config.agility = 2;
    config.combat = 2;
    expect(applyFilter(store.getState(), "08089", config)).toBeFalsy();
  });

  it("handles case: wild", () => {
    const config = structuredClone(defaultConfig);
    config.wild = 2;
    expect(applyFilter(store.getState(), "02303", config)).toBeFalsy();
    expect(applyFilter(store.getState(), "03018", config)).toBeTruthy();
  });

  it("handles case: any", () => {
    const config = structuredClone(defaultConfig);
    config.any = 2;
    expect(applyFilter(store.getState(), "02303", config)).toBeTruthy();
    expect(applyFilter(store.getState(), "03018", config)).toBeTruthy();
    expect(applyFilter(store.getState(), "60505", config)).toBeFalsy();
  });

  it("handles case: any + other", () => {
    const config = structuredClone(defaultConfig);
    config.any = 2;
    config.willpower = 2;
    expect(applyFilter(store.getState(), "50001", config)).toBeTruthy();
    expect(applyFilter(store.getState(), "08070", config)).toBeFalsy();
    expect(applyFilter(store.getState(), "01089", config)).toBeFalsy();
  });
});

describe("filter: card tags", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
    store.setState({
      cardTags: {
        tags: ["Favorites", "Upgrade"],
        cardTags: {
          "01016": ["Upgrade"],
          "07211a": ["Favorites"],
        },
        favorites: {
          "01001": true,
        },
      },
    });
  });

  function applyFilter(
    state: StoreState,
    code: string,
    value: string[],
    deck?: Pick<ResolvedDeck, "deckCardTags">,
  ) {
    return filterCardTags(
      value,
      state.cardTags,
      state.metadata,
      selectLookupTables(state).relations.fronts,
      deck,
    )?.(state.metadata.cards[code]);
  }

  it("returns no filter when no tags are selected", () => {
    const state = store.getState();
    expect(
      filterCardTags(
        [],
        state.cardTags,
        state.metadata,
        selectLookupTables(state).relations.fronts,
      ),
    ).toBeUndefined();
  });

  it("matches cards assigned to a selected tag", () => {
    const state = store.getState();
    const upgrade = getCardTagFilterCode("Upgrade");
    expect(applyFilter(state, "01016", [upgrade])).toBeTruthy();
    expect(applyFilter(state, "01017", [upgrade])).toBeFalsy();
  });

  it("matches favorite assignments", () => {
    const state = store.getState();
    expect(applyFilter(state, "01001", [CARD_TAG_FAVORITE_ID])).toBeTruthy();
    expect(applyFilter(state, "01002", [CARD_TAG_FAVORITE_ID])).toBeFalsy();
  });

  it("matches duplicate and back cards by canonical card identity", () => {
    const state = store.getState();
    expect(
      applyFilter(state, "01516", [getCardTagFilterCode("Upgrade")]),
    ).toBeTruthy();
    expect(
      applyFilter(state, "07211b", [getCardTagFilterCode("Favorites")]),
    ).toBeTruthy();
  });

  it("does not match alternate cards as the same card identity", () => {
    const state = store.getState();
    expect(applyFilter(state, "90024", [CARD_TAG_FAVORITE_ID])).toBeFalsy();
  });

  it("matches deck-local tags only with deck context", () => {
    const state = store.getState();
    const filterCode = getCardTagFilterCode("Scenario");
    const deck = {
      deckCardTags: {
        "01017": ["Scenario"],
      },
    } satisfies Pick<ResolvedDeck, "deckCardTags">;

    expect(applyFilter(state, "01017", [filterCode])).toBeFalsy();
    expect(applyFilter(state, "01017", [filterCode], deck)).toBeTruthy();
    expect(applyFilter(state, "01018", [filterCode], deck)).toBeFalsy();
  });
});

describe("filter: ownership", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  function applyFilter(state: StoreState, code: string, config: Collection) {
    return filterOwnership({
      card: state.metadata.cards[code],
      metadata: state.metadata,
      lookupTables: selectLookupTables(state),
      collection: config,
      showAllCards: false, // TODO: test.
    });
  }

  it("handles case: pack owned", () => {
    const state = store.getState();
    expect(applyFilter(state, "51007", {})).toBeFalsy();
    expect(applyFilter(state, "51007", { rtdwl: 1 })).toBeTruthy();
  });

  it("handles case: new / old formats", () => {
    const state = store.getState();
    expect(applyFilter(state, "02301", {})).toBeFalsy();
    expect(applyFilter(state, "02301", { litas: 1 })).toBeTruthy();
    expect(applyFilter(state, "02301", { dwlp: 1 })).toBeTruthy();
  });

  it("handles case: core set", () => {
    const state = store.getState();
    expect(applyFilter(state, "01039", {})).toBeFalsy();
    expect(applyFilter(state, "01039", { core: 1 })).toBeTruthy();
    expect(applyFilter(state, "01039", { rcore: 1 })).toBeTruthy();
  });

  it("handles case: revised core", () => {
    const state = store.getState();
    expect(applyFilter(state, "01539", { core: 1 })).toBeTruthy();
    expect(applyFilter(state, "01539", { rcore: 1 })).toBeTruthy();
  });

  it("handles case: extended revised core", () => {
    const state = store.getState();
    expect(applyFilter(state, "51007", { core: 1 })).toBeFalsy();
    expect(applyFilter(state, "51007", { rcore: 1 })).toBeTruthy();
  });

  it("handles case: reprints", () => {
    const state = store.getState();
    expect(applyFilter(state, "01039", {})).toBeFalsy();
    expect(applyFilter(state, "01039", { har: 1 })).toBeTruthy();
  });

  it("handles case: charisma reprint", () => {
    const state = store.getState();
    expect(applyFilter(state, "01694", { core: 1, dwlp: 1 })).toBeFalsy();
    expect(applyFilter(state, "02158", { core: 1, dwlp: 1 })).toBeTruthy();
  });
});

describe("filter: investigator weakness access", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  function applyFilter(state: StoreState, code: string, target: string) {
    const lookupTables = selectLookupTables(state);
    return filterInvestigatorWeaknessAccess(
      state.metadata.cards[code],
      lookupTables,
    )?.(state.metadata.cards[target]);
  }

  it("handles case: weakness is required by investigator", () => {
    const state = store.getState();
    expect(applyFilter(state, "60101", "60103")).toBeTruthy();
  });

  it("handles case: weakness is required by other investigator", () => {
    const state = store.getState();
    expect(applyFilter(state, "60101", "06009")).toBeFalsy();
  });

  it("handles case: weakness is basic weakness", () => {
    const state = store.getState();
    expect(applyFilter(state, "60101", "01000")).toBeTruthy();
    expect(applyFilter(state, "60101", "01100")).toBeTruthy();
  });

  it("handles case: weakness is a faction-restricted basic weakness", () => {
    const state = store.getState();
    expect(applyFilter(state, "01001", "09124")).toBeTruthy();
    expect(applyFilter(state, "01001", "09128")).toBeFalsy();
  });

  it("handles case: weakness is multi-stage weakness", () => {
    const state = store.getState();
    expect(applyFilter(state, "60101", "04042")).toBeTruthy();
  });

  it("handles case: weakness is bonded", () => {
    const state = store.getState();
    expect(applyFilter(state, "60101", "06283")).toBeFalsy();
  });
});

describe("filter: custom content options", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  it("handles case: text filters", () => {
    const option = {
      text: ["<b>Fight\\.<\\/b>"],
      level: {
        min: 0,
        max: 3,
      },
    };

    const state = store.getState();
    const buildQlInterpreter = selectStaticBuildQlInterpreter(state);
    const lookupTables = selectLookupTables(state);
    const filter = makeOptionFilter(option, buildQlInterpreter, lookupTables);
    expect(filter?.(state.metadata.cards["05187"])).toBeTruthy();
    expect(filter?.(state.metadata.cards["60127"])).toBeFalsy();
  });

  it("handles case: text_exact filters", () => {
    const option = {
      text: ["<b>Fight.</b>"],
      level: {
        min: 0,
        max: 3,
      },
    };

    const state = store.getState();
    const buildQlInterpreter = selectStaticBuildQlInterpreter(state);
    const lookupTables = selectLookupTables(state);

    const filter = makeOptionFilter(option, buildQlInterpreter, lookupTables);
    expect(filter?.(state.metadata.cards["05187"])).toBeTruthy();
    expect(filter?.(state.metadata.cards["60127"])).toBeFalsy();
  });
});

describe("filter: tag fallbacks", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  it("matches pa. tags", () => {
    const filter = filterTagFallback("pa", true);
    const state = store.getState();
    const cards = state.metadata.cards;
    expect(filter(cards["10064"])).toBeTruthy();
    expect(filter(cards["07194"])).toBeFalsy();
  });

  it("matches fa. tags", () => {
    const filter = filterTagFallback("fa", true);
    const state = store.getState();
    const cards = state.metadata.cards;
    expect(filter(cards["08122"])).toBeTruthy();
    expect(filter(cards["08080"])).toBeFalsy();
  });

  it("matches se. tags", () => {
    const filter = filterTagFallback("se", true);
    const state = store.getState();
    const cards = state.metadata.cards;
    expect(filter(cards["04311"])).toBeTruthy();
    expect(filter(cards["10105"])).toBeFalsy();
  });

  it("matches hd. tags", () => {
    const filter = filterTagFallback("hd", true);
    const state = store.getState();
    const cards = state.metadata.cards;
    expect(filter(cards["11106"])).toBeTruthy();
    expect(filter(cards["09005"])).toBeTruthy();
    expect(filter(cards["05114"])).toBeFalsy();
  });

  it("matches hh. tags", () => {
    const filter = filterTagFallback("hh", true);
    const state = store.getState();
    const cards = state.metadata.cards;
    expect(filter(cards["11106"])).toBeTruthy();
    expect(filter(cards["04304"])).toBeTruthy();
    expect(filter(cards["09123"])).toBeFalsy();
  });
});
