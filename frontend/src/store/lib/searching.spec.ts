import { beforeAll, describe, expect, it } from "vitest";
import type { StoreApi } from "zustand";
import { getMockStore } from "@/test/get-mock-store";
import type { StoreState } from "../slices";
import type { Search } from "../slices/lists.types";
import { applySearch, prepareSearchContent } from "./searching";

describe("searching", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  it("matches backside text double-sided cards", () => {
    const state = store.getState();
    const card = state.metadata.cards["02063"];
    const search = makeSearch("completed Extracurricular Activity", {
      includeBacks: true,
      includeGameText: true,
    });

    expect(card.real_back_text).toContain("completed Extracurricular Activity");
    expect(applySearch(search, [card], state.metadata)).toEqual([card]);
  });

  it("matches backside flavor double-sided cards without backside text", () => {
    const state = store.getState();
    const card = state.metadata.cards["09605"];
    const search = makeSearch("otherworldly figures prowling its halls", {
      includeBacks: true,
      includeFlavor: true,
    });

    expect(card.real_back_text).toBeFalsy();
    expect(card.real_back_flavor).toContain(
      "otherworldly figures prowling its halls",
    );
    expect(applySearch(search, [card], state.metadata)).toEqual([card]);
  });

  it("matches backside names on double-sided cards without backside text", () => {
    const state = store.getState();
    const card = state.metadata.cards["02077"];
    const search = makeSearch("Back Hall Doorway", {
      includeBacks: true,
      includeName: true,
    });

    expect(card.real_back_text).toBeFalsy();
    expect(card.real_back_name).toBe("Back Hall Doorway");
    expect(applySearch(search, [card], state.metadata)).toEqual([card]);
  });

  it("matches each comma-separated card abbreviation", () => {
    const state = store.getState();
    const card = {
      ...state.metadata.cards["12013"],
      abbreviation: "izzie, izzy",
    };

    for (const abbreviation of ["izzie", "izzy"]) {
      const search = makeSearch(abbreviation, { includeName: true });
      expect(applySearch(search, [card], state.metadata)).toEqual([card]);
    }
  });

  describe("card id shortcut", () => {
    it("matches only the card with that id", () => {
      const { cards } = store.getState().metadata;
      const candidates = [cards["01001"], cards["01145"], cards["09536"]];

      expect(
        applySearch(makeSearch("01001"), candidates, store.getState().metadata),
      ).toEqual([cards["01001"]]);
    });

    it("matches the front of a linked back", () => {
      const { cards } = store.getState().metadata;
      const candidates = [cards["01001"], cards["09536"], cards["09536b"]];

      expect(
        applySearch(
          makeSearch("09536b"),
          candidates,
          store.getState().metadata,
        ),
      ).toEqual([cards["09536"], cards["09536b"]]);
    });
  });

  describe("non-english locales", () => {
    const labels = { victory: "Sieg", vengeance: "Rache" };

    function searchTranslatedCard(value: string) {
      const { metadata } = store.getState();
      const card = { ...metadata.cards["01145"], name: "Die Rache wartet" };
      const fields = makeSearch(value, { includeName: true });
      const content = prepareSearchContent(
        [card],
        metadata,
        fields,
        "de",
        labels,
      );
      return applySearch(fields, [card], metadata, content).length;
    }

    it("matches both the translated and the english name", () => {
      expect(searchTranslatedCard("Rache wartet")).toBe(1);
      expect(searchTranslatedCard("Vengeance Awaits")).toBe(1);
    });
  });
});

function makeSearch(value: string, overrides: Partial<Search> = {}): Search {
  return {
    includeBacks: false,
    includeFlavor: false,
    includeGameText: false,
    includeName: false,
    mode: "simple",
    value,
    ...overrides,
  };
}
