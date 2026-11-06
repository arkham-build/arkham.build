import {
  type Card,
  type Deck,
  type DeckOption,
  SPECIAL_CARD_CODES,
} from "@arkham-build/shared";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getMockStore } from "@/test/get-mock-store";
import * as cardSelectors from "../selectors/cards";
import { selectConstrainedCardPool } from "../selectors/cards";
import {
  selectBuildQlInterpreter,
  selectLocaleSortingCollator,
  selectLookupTables,
  selectMetadata,
} from "../selectors/shared";
import type { StoreState } from "../slices";
import { makeDeck } from "./deck-factory";
import { encodeSealedDeck } from "./deck-meta";
import { validateDeck } from "./deck-validation";
import { fillDeck } from "./draft";
import { resolveDeck } from "./resolve-deck";

describe("fillDeck", () => {
  let baseState: StoreState;

  beforeAll(async () => {
    baseState = (await getMockStore()).getState();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function card(code: string, properties: Partial<Card> = {}): Card {
    return {
      ...baseState.metadata.cards["01088"],
      code,
      real_name: code,
      real_traits: "",
      faction_code: "neutral",
      ...properties,
    };
  }

  function scenario(cards: Card[], size = 3, options: DeckOption[] = []) {
    const investigator: Card = {
      ...baseState.metadata.cards["01001"],
      deck_requirements: { size, card: {}, random: [] },
      deck_options: [
        ...options,
        {
          level: { min: 0, max: 5 },
          faction: [
            "guardian",
            "seeker",
            "rogue",
            "mystic",
            "survivor",
            "neutral",
          ],
        },
      ],
    };
    const state: StoreState = {
      ...baseState,
      metadata: {
        ...baseState.metadata,
        cards: {
          [investigator.code]: investigator,
          ...Object.fromEntries(cards.map((entry) => [entry.code, entry])),
        },
      },
    };
    const deck = makeDeck({
      investigator_code: investigator.code,
      investigator_name: investigator.real_name,
      name: "Draft test",
      slots: {},
    });
    vi.spyOn(Math, "random").mockReturnValue(0);
    return { state, deck };
  }

  function expectValid(state: StoreState, deck: Deck) {
    const metadata = selectMetadata(state);
    const lookupTables = selectLookupTables(state);
    const resolved = resolveDeck(
      { metadata, lookupTables },
      selectLocaleSortingCollator(state),
      deck,
    );
    expect(
      validateDeck(
        resolved,
        metadata,
        lookupTables,
        selectBuildQlInterpreter(state),
      ).errors,
    ).toEqual([]);
    return resolved;
  }

  it("constructs the card pool once for ordinary additions", () => {
    const { state, deck } = scenario([card("ordinary", { deck_limit: 3 })]);
    const selectPool = vi.spyOn(cardSelectors, "selectConstrainedCardPool");

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ ordinary: 3 });
    expect(selectPool).toHaveBeenCalledTimes(1);
    expectValid(state, result);
  });

  it.each([{ deck_options: [] }, { restrictions: undefined }])(
    "refreshes the pool when an added card has the key: %j",
    (properties) => {
      const { state, deck } = scenario([
        card("modifier", { ...properties, deck_limit: 1 }),
        card("ordinary"),
      ]);
      const selectPool = vi.spyOn(cardSelectors, "selectConstrainedCardPool");

      const result = fillDeck(state, deck);

      expect(result.slots).toEqual({ modifier: 1, ordinary: 2 });
      expect(selectPool).toHaveBeenCalledTimes(2);
      expectValid(state, result);
    },
  );

  it.each([false, true])(
    "includes newly accessible cards after a pool change (minimum: %s)",
    (hasMinimum) => {
      const { state, deck } = scenario(
        [
          card("expander", {
            permanent: true,
            deck_limit: 1,
            deck_options: [
              { level: { min: 0, max: 0 }, faction: ["guardian"] },
            ],
          }),
          card("newly-accessible", { faction_code: "guardian" }),
        ],
        2,
      );
      state.metadata.cards["01001"].deck_options = [
        ...(hasMinimum
          ? [
              {
                faction: ["guardian"],
                atleast: { min: 2, factions: 1 },
                virtual: true,
              },
            ]
          : []),
        { level: { min: 0, max: 0 }, faction: ["neutral"] },
      ];
      const selectPool = vi.spyOn(cardSelectors, "selectConstrainedCardPool");

      const result = fillDeck(state, deck);

      expect(result.slots).toEqual({ expander: 1, "newly-accessible": 2 });
      expect(selectPool).toHaveBeenCalledTimes(2);
      expectValid(state, result);
    },
  );

  it("removes cards excluded by newly added deck options", () => {
    const { state, deck } = scenario(
      [
        card("restrictor", {
          permanent: true,
          deck_limit: 1,
          deck_options: [
            { not: true, type: ["asset"], level: { min: 0, max: 5 } },
          ],
        }),
        card("excluded", { type_code: "asset" }),
        card("ordinary"),
      ],
      2,
    );
    const selectPool = vi.spyOn(cardSelectors, "selectConstrainedCardPool");

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ restrictor: 1, ordinary: 2 });
    expect(selectPool).toHaveBeenCalledTimes(2);
    expectValid(state, result);
  });

  it("keeps the parent pool when a pool-changing branch fails", () => {
    const { state, deck } = scenario(
      [
        card("restrictor", {
          permanent: true,
          deck_limit: 1,
          deck_options: [
            { not: true, type: ["asset"], level: { min: 0, max: 5 } },
          ],
        }),
        card("required", { type_code: "asset", real_traits: "Insight." }),
      ],
      2,
      [{ trait: ["Insight"], atleast: { min: 2, traits: 1 }, virtual: true }],
    );
    const selectPool = vi.spyOn(cardSelectors, "selectConstrainedCardPool");

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ required: 2 });
    expect(selectPool).toHaveBeenCalledTimes(2);
    expectValid(state, result);
  });

  it("excludes level-zero cards with a taboo XP cost", () => {
    const { state, deck } = scenario([
      card("costly"),
      card("free", { deck_limit: 3 }),
    ]);
    state.metadata.taboos = {
      ...state.metadata.taboos,
      "costly-1": { code: "costly", taboo_xp: 2 },
    };
    deck.taboo_id = 1;

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ free: 3 });
    expectValid(state, result);
    expect(deck.slots).toEqual({});
  });

  it("does not draft customizable cards using unpurchased properties", () => {
    const axe = baseState.metadata.cards["09022"];
    const { state, deck } = scenario([axe, card("free")], 2);
    state.metadata.cards["01001"].deck_options = [
      { level: { min: 0, max: 5 }, trait: ["Relic"] },
      { level: { min: 0, max: 5 }, faction: ["neutral"] },
    ];
    const resolved = resolveDeck(
      { metadata: state.metadata, lookupTables: selectLookupTables(state) },
      selectLocaleSortingCollator(state),
      deck,
    );
    expect(
      selectConstrainedCardPool(state, { deck: resolved })?.filteredCards.map(
        (entry) => entry.code,
      ),
    ).toContain(axe.code);

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ free: 2 });
    expectValid(state, result);
  });

  it("counts existing duplicate printings against one canonical limit", () => {
    const original = card("original");
    const { state, deck } = scenario([
      original,
      card("reprint", {
        real_name: original.real_name,
        duplicate_of_code: original.code,
      }),
      card("other", { deck_limit: 1 }),
    ]);
    deck.slots = { reprint: 1 };

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ reprint: 1, original: 1, other: 1 });
    expectValid(state, result);
  });

  it("backs out of a late Underworld Support choice", () => {
    const support =
      baseState.metadata.cards[SPECIAL_CARD_CODES.UNDERWORLD_SUPPORT];
    const { state, deck } = scenario(
      [
        support,
        card("first"),
        card("second"),
        card("filler", { deck_limit: 4 }),
      ],
      6,
    );
    deck.slots = { first: 1, second: 1 };

    const result = fillDeck(state, deck);

    expect(result.slots[support.code]).toBeUndefined();
    expectValid(state, result);
  });

  it("allows Underworld Support on a different, viable path", () => {
    const support =
      baseState.metadata.cards[SPECIAL_CARD_CODES.UNDERWORLD_SUPPORT];
    const { state, deck } = scenario([support, card("filler")], 6);

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ [support.code]: 1, filler: 1 });
    expectValid(state, result);
  });

  it("rejects Underworld Support when existing titles are duplicated", () => {
    const support =
      baseState.metadata.cards[SPECIAL_CARD_CODES.UNDERWORLD_SUPPORT];
    const { state, deck } = scenario(
      [support, card("first"), card("filler", { deck_limit: 5 })],
      7,
    );
    deck.slots = { first: 2 };

    const result = fillDeck(state, deck);

    expect(result.slots[support.code]).toBeUndefined();
    expectValid(state, result);
  });

  it("backs out of Forced Learning when the pool cannot fill the larger deck", () => {
    const learning = baseState.metadata.cards["08031"];
    const { state, deck } = scenario([learning, card("filler")], 2);

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ filler: 2 });
    expectValid(state, result);
  });

  it.each([
    { trait: ["Insight"], atleast: { min: 2, traits: 1 } },
    { type: ["event"], atleast: { min: 2, types: 1 } },
    { faction: ["guardian"], atleast: { min: 2, factions: 1 } },
  ] satisfies DeckOption[])("reserves capacity for a minimum: %j", (option) => {
    const { state, deck } = scenario(
      [
        card("unrelated", { type_code: "asset" }),
        card("required", {
          faction_code: "guardian",
          type_code: "event",
          real_traits: "Insight.",
        }),
      ],
      3,
      [{ ...option, virtual: true }],
    );

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ unrelated: 1, required: 2 });
    expectValid(state, result);
  });

  it("satisfies minimum counts across multiple factions", () => {
    const { state, deck } = scenario(
      [
        card("neutral"),
        card("guardian", { faction_code: "guardian" }),
        card("seeker", { faction_code: "seeker" }),
      ],
      4,
      [
        {
          faction: ["guardian", "seeker", "rogue"],
          atleast: { min: 2, factions: 2 },
          virtual: true,
        },
      ],
    );

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ guardian: 2, seeker: 2 });
    expectValid(state, result);
  });

  it("lets multiclass cards satisfy several faction minimums at once", () => {
    const { state, deck } = scenario(
      [
        card("multiclass", {
          faction_code: "guardian",
          faction2_code: "seeker",
        }),
      ],
      2,
      [
        {
          faction: ["guardian", "seeker"],
          atleast: { min: 2, factions: 2 },
          virtual: true,
        },
      ],
    );

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ multiclass: 2 });
    expectValid(state, result);
  });

  it("fails before searching when a composition minimum is impossible", () => {
    const { state, deck } = scenario([card("unrelated")], 2, [
      { trait: ["Insight"], atleast: { min: 1, traits: 1 }, virtual: true },
    ]);

    expect(() => fillDeck(state, deck)).toThrow("Card pool exhausted");
    expect(Math.random).not.toHaveBeenCalled();
    expect(deck.slots).toEqual({});
  });

  it("does not exceed a sealed quantity below the card's deck limit", () => {
    const { state, deck } = scenario([card("limited"), card("filler")]);
    deck.meta = JSON.stringify(
      encodeSealedDeck({ name: "Test", cards: { limited: 1, filler: 2 } }),
    );

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ limited: 1, filler: 2 });
    expectValid(state, result);
  });

  it("shares sealed quantities across canonical duplicate printings", () => {
    const original = card("original");
    const { state, deck } = scenario([
      original,
      card("reprint", {
        real_name: original.real_name,
        duplicate_of_code: original.code,
      }),
      card("filler"),
    ]);
    deck.slots = { reprint: 1 };
    deck.meta = JSON.stringify(
      encodeSealedDeck({ name: "Test", cards: { reprint: 1, filler: 2 } }),
    );

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ reprint: 1, filler: 2 });
    expectValid(state, result);
  });

  it("adds sealed copies from different printings to the same inventory", () => {
    const original = card("original");
    const { state, deck } = scenario([
      original,
      card("reprint", {
        real_name: original.real_name,
        duplicate_of_code: original.code,
      }),
      card("filler"),
    ]);
    deck.meta = JSON.stringify(
      encodeSealedDeck({
        name: "Test",
        cards: { original: 1, reprint: 1, filler: 1 },
      }),
    );

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ original: 2, filler: 1 });
    expectValid(state, result);
  });

  it("ignores sideboard copies when checking sealed quantities", () => {
    const { state, deck } = scenario([card("limited"), card("filler")]);
    deck.sideSlots = { limited: 1 };
    deck.meta = JSON.stringify(
      encodeSealedDeck({ name: "Test", cards: { limited: 2, filler: 2 } }),
    );

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ limited: 2, filler: 1 });
    expectValid(state, result);
  });

  it("does not check the starting deck against sealed quantities", () => {
    const { state, deck } = scenario([card("limited")], 2);
    deck.slots = { limited: 2 };
    deck.meta = JSON.stringify(
      encodeSealedDeck({ name: "Test", cards: { limited: 1 } }),
    );

    const result = fillDeck(state, deck);

    expect(result).toBe(deck);
    expectValid(state, result);
  });

  it("rejects a sealed pool that cannot satisfy a composition minimum", () => {
    const { state, deck } = scenario(
      [card("insight", { real_traits: "Insight." }), card("filler")],
      3,
      [{ trait: ["Insight"], atleast: { min: 2, traits: 1 }, virtual: true }],
    );
    deck.meta = JSON.stringify(
      encodeSealedDeck({ name: "Test", cards: { insight: 1, filler: 2 } }),
    );

    expect(() => fillDeck(state, deck)).toThrow("Card pool exhausted");
    expect(Math.random).not.toHaveBeenCalled();
  });

  it("does not exceed aggregate off-class access", () => {
    const { state, deck } = scenario([
      card("offclass", { faction_code: "guardian" }),
      card("neutral"),
    ]);
    state.metadata.cards["01001"].deck_options = [
      { level: { min: 0, max: 0 }, faction: ["neutral"] },
      { level: { min: 0, max: 0 }, faction: ["guardian"], limit: 1 },
    ];

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ offclass: 1, neutral: 2 });
    expectValid(state, result);
  });

  it("satisfies overlapping trait and type minimums", () => {
    const { state, deck } = scenario(
      [
        card("unrelated"),
        card("both", {
          type_code: "skill",
          real_traits: "Insight.",
          deck_limit: 1,
        }),
        card("skill", { type_code: "skill", deck_limit: 1 }),
        card("insight", { real_traits: "Insight.", deck_limit: 1 }),
      ],
      3,
      [
        { trait: ["Insight"], atleast: { min: 2, traits: 1 }, virtual: true },
        { type: ["skill"], atleast: { min: 2, types: 1 }, virtual: true },
      ],
    );

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ both: 1, skill: 1, insight: 1 });
    expectValid(state, result);
  });

  it("allows non-counting cards to contribute to composition minimums", () => {
    const { state, deck } = scenario(
      [
        card("permanent", { permanent: true, faction_code: "guardian" }),
        card("filler"),
      ],
      2,
      [
        {
          faction: ["guardian"],
          atleast: { min: 2, factions: 1 },
          virtual: true,
        },
      ],
    );

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ permanent: 2, filler: 2 });
    expectValid(state, result);
  });

  it.each(
    ["05002", "03006", "89001"].flatMap((code) =>
      [1, 42, 2026].map((seed) => ({ code, seed })),
    ),
  )(
    "fills an investigator with composition requirements: $code, seed $seed",
    ({ code, seed: initialSeed }) => {
      const investigator = baseState.metadata.cards[code];
      const slots = Object.fromEntries(
        Object.keys(investigator.deck_requirements?.card ?? {}).map(
          (required) => [
            required,
            baseState.metadata.cards[required].deck_limit ?? 1,
          ],
        ),
      );
      slots[SPECIAL_CARD_CODES.RANDOM_BASIC_WEAKNESS] = 1;
      const deck = makeDeck({
        investigator_code: code,
        investigator_name: investigator.real_name,
        name: "Composition test",
        slots,
      });
      let seed = initialSeed;
      vi.spyOn(Math, "random").mockImplementation(() => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 2 ** 32;
      });

      const result = fillDeck(baseState, deck);

      expect(result.slots).toMatchObject(slots);
      expectValid(baseState, result);
    },
  );
});
