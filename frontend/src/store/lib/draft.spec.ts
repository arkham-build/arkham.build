import {
  type Card,
  type Deck,
  type DeckOption,
  SPECIAL_CARD_CODES,
} from "@arkham-build/shared";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getMockStore } from "@/test/get-mock-store";
import {
  selectBuildQlInterpreter,
  selectLocaleSortingCollator,
  selectLookupTables,
  selectMetadata,
} from "../selectors/shared";
import type { StoreState } from "../slices";
import { createAdapter } from "./deck-crud";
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

  it("fills parallel Jim's main and Spirit decks", async () => {
    const store = await getMockStore();
    store.getState().initCreate("02004", SPECIAL_CARD_CODES.PARALLEL_JIM);
    store.getState().deckCreateSetApplyUltimatumOfChaos(true);
    vi.spyOn(Math, "random").mockReturnValue(0);

    const result = createAdapter.format(store.getState());
    const resolved = expectValid(store.getState(), result);
    const spirits = Object.values(resolved.cards.extraSlots).filter(
      ({ card }) => card.xp != null,
    );

    expect(resolved.stats.deckSize).toBe(30);
    expect(resolved.stats.xpRequired).toBe(0);
    expect(resolved.extraSlots?.["90053"]).toBe(1);
    expect(spirits).toHaveLength(9);
    expect(new Set(spirits.map(({ card }) => card.real_name)).size).toBe(9);
    for (const { card } of spirits) {
      expect(card.xp).toBe(0);
      expect(card.real_traits).toContain("Ally.");
      expect(resolved.extraSlots?.[card.code]).toBe(1);
    }
  });

  it("fails without changing the deck when the Spirit pool is exhausted", async () => {
    const store = await getMockStore();
    store.getState().initCreate("02004", SPECIAL_CARD_CODES.PARALLEL_JIM);
    const filler = card("filler", { deck_limit: 30 });
    store.setState((state) => ({
      metadata: {
        ...state.metadata,
        cards: { ...state.metadata.cards, [filler.code]: filler },
      },
    }));
    store.getState().deckCreateSetSealed({
      name: "No allies",
      cards: { [filler.code]: 30 },
    });
    const state = store.getState();
    const deck = createAdapter.format(state);
    const slots = { ...deck.slots };
    const meta = deck.meta;
    vi.spyOn(Math, "random").mockReturnValue(0);

    expect(() => fillDeck(state, deck)).toThrow("Card pool exhausted");
    expect(deck.slots).toEqual(slots);
    expect(deck.meta).toBe(meta);
  });

  it("includes newly accessible cards after a pool change", () => {
    const { state, deck } = scenario(
      [
        card("expander", {
          permanent: true,
          deck_limit: 1,
          deck_options: [{ level: { min: 0, max: 0 }, faction: ["guardian"] }],
        }),
        card("newly-accessible", { faction_code: "guardian" }),
      ],
      2,
    );
    state.metadata.cards["01001"].deck_options = [
      {
        faction: ["guardian"],
        atleast: { min: 2, factions: 1 },
        virtual: true,
      },
      { level: { min: 0, max: 0 }, faction: ["neutral"] },
    ];

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ expander: 1, "newly-accessible": 2 });
    expectValid(state, result);
  });

  it("backs out of a deck option card that excludes cards a minimum needs", () => {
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

    const result = fillDeck(state, deck);

    expect(result.slots).toEqual({ required: 2 });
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

  it("fails when no card can satisfy a composition minimum", () => {
    const { state, deck } = scenario([card("unrelated")], 2, [
      { trait: ["Insight"], atleast: { min: 1, traits: 1 }, virtual: true },
    ]);

    expect(() => fillDeck(state, deck)).toThrow("Card pool exhausted");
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

  it.each(["05002", "03006", "89001"].map((code) => ({ code, seed: 42 })))(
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
