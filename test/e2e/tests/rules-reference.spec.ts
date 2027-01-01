import { expect, type Locator, test } from "@playwright/test";
import metadataResponse from "../../fixtures/stubs/metadata.json" with { type: "json" };
import { mockApiCalls } from "./mocks";

const ENTRY_COUNT = 40;
const TARGET_ENTRY_ID = "1.030";
const SEARCH_TERM = "zebrafish";
const SEARCH_MATCH_IDS = ["1.005", "1.017"];

const grimoireResponse = {
  entries: Array.from({ length: ENTRY_COUNT }, (_, i) => {
    const id = `1.${String(i + 1).padStart(3, "0")}`;

    return {
      citation: "grimoire-1.0",
      id,
      section: "keywords",
      text: SEARCH_MATCH_IDS.includes(id)
        ? `A ${SEARCH_TERM} rule.`
        : "Lorem ipsum dolor sit amet. ".repeat(20),
      title: `Rule ${id}`,
    };
  }),
  errata: [],
  faq: [
    {
      citation: "rules-form",
      date: "2026-03-01",
      id: 1,
      position: 1,
      question: "Test question?",
      ruling: "General ruling.",
      type: "rules-form",
    },
    {
      card_codes: ["01001"],
      citation: "grimoire-1.0",
      id: 2,
      position: 2,
      question: "Grimoire card question?",
      ruling: "Card ruling.",
      type: "faq",
    },
    {
      citation: "grimoire-1.1",
      cycles: ["core"],
      id: 3,
      position: 3,
      question: "Grimoire campaign question?",
      ruling: "Campaign ruling.",
      type: "faq",
    },
    {
      citation: "faq-1.0",
      id: 4,
      position: 4,
      question: "Old general question?",
      ruling: "General ruling about 背刺.",
      type: "faq",
    },
    {
      card_codes: ["01001"],
      citation: "faq-1.0",
      id: 5,
      position: 5,
      question: "Old card question?",
      ruling: "Card ruling.",
      type: "faq",
    },
  ],
  rules_versions: [
    { citation: "faq-1.0", date: "2025-06-01" },
    { citation: "grimoire-1.0", date: "2026-01-01" },
    { citation: "grimoire-1.1", date: "2026-02-01" },
  ],
  sections: [
    {
      citation: null,
      id: "keywords",
      position: 1,
      text: null,
      title: "Keywords",
    },
  ],
};

test.beforeEach(async ({ page }) => {
  await mockApiCalls(page);
  await page.route("**/v2/public/grimoire*", async (route) => {
    await route.fulfill({ json: grimoireResponse });
  });
});

test.describe("rules reference", () => {
  test("opens a grimoire deep link in chapter 2", async ({ page }) => {
    await page.goto(`/rules?tab=faq#grimoire-entry-${TARGET_ENTRY_ID}`);

    await expect(page.getByRole("tab", { name: "Chapter 2" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page).toHaveURL(/[?&]tab=chapter_2/);
    await expect(
      page.locator(`#grimoire-entry-${TARGET_ENTRY_ID.replace(".", "\\.")}`),
    ).toBeInViewport();

    await page.getByRole("tab", { name: "FAQ" }).click();

    await expect(page).toHaveURL(/[?&]tab=faq$/);
    expect(new URL(page.url()).hash).toBe("");

    await page.reload();

    await expect(page.getByRole("tab", { name: "FAQ" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByText("Test question?")).toBeVisible();
  });
});

test.describe("rules reference search", () => {
  test("filters chapter 2 entries and table of contents", async ({ page }) => {
    await page.goto("/rules?tab=chapter_2");

    const entries = page.locator("article.grimoire-entry");
    const tocLinks = page.locator(
      'nav.grimoire-toc a[href^="#grimoire-entry-"]',
    );

    await expect(entries).toHaveCount(ENTRY_COUNT);
    await expect(tocLinks).toHaveCount(ENTRY_COUNT);

    await page.locator("#rules-search").fill(SEARCH_TERM);

    await expect(
      page.getByText(`2 entries matching “${SEARCH_TERM}”`),
    ).toBeVisible();
    await expect(entries).toHaveCount(SEARCH_MATCH_IDS.length);
    await expect(tocLinks).toHaveText(
      SEARCH_MATCH_IDS.map((id) => `Rule ${id}`),
    );

    await page.locator("#rules-search").fill("");

    await expect(entries).toHaveCount(ENTRY_COUNT);
    await expect(tocLinks).toHaveCount(ENTRY_COUNT);
  });
});

test.describe("rules reference faq filters", () => {
  test("narrows the faq by type and source", async ({ page }) => {
    await page.goto("/rules?tab=faq");

    const filters = page.getByRole("complementary", { name: "Filters" });
    const summary = page.locator("main output").filter({ hasText: /entr/ });

    const cards = filters.getByRole("checkbox", { name: /^Cards/ });
    const grimoire = filters.getByRole("checkbox", {
      name: /^Arkham Grimoire/,
    });

    const toggle = async (checkbox: Locator, checked: boolean) => {
      await checkbox.locator("xpath=ancestor::label").click();
      await expect(checkbox).toBeChecked({ checked });
    };

    await expect(summary).toHaveText("5 entries");

    await toggle(cards, true);
    await expect(summary).toHaveText("2 entries");

    await toggle(grimoire, true);
    await expect(summary).toHaveText("1 entry");
    await expect(page.getByText("Grimoire card question?")).toBeVisible();

    await toggle(cards, false);
    await expect(summary).toHaveText("2 entries");

    await filters
      .getByRole("button", { name: "Expand Arkham Grimoire" })
      .click();
    await toggle(filters.getByRole("checkbox", { name: /^v1\.0/ }), false);

    await expect(summary).toHaveText("1 entry");
    await expect(page.getByText("Grimoire campaign question?")).toBeVisible();
  });
});

test.describe("rules reference faq search", () => {
  test("finds entries by card subtitle, campaign name and short CJK text", async ({
    page,
  }) => {
    await page.route("**/v1/cache/metadata/en*", async (route) => {
      await route.fulfill({
        json: {
          ...metadataResponse,
          data: {
            ...metadataResponse.data,
            campaign: [
              {
                code: "test_campaign",
                cycle_code: "core",
                real_name: "Night of the Zealot",
                scenarios: [],
              },
            ],
          },
        },
      });
    });

    await page.goto("/rules?tab=faq");

    const search = page.locator("#rules-search");
    const summary = page.locator("main output").filter({ hasText: /entr/ });

    await expect(summary).toHaveText("5 entries");

    await search.fill("The Fed");
    await expect(summary).toHaveText("2 entries");
    await expect(page.getByText("Grimoire card question?")).toBeVisible();
    await expect(page.getByText("Old card question?")).toBeVisible();

    await search.fill("Night of the Zealot");
    await expect(summary).toHaveText("1 entry");
    await expect(page.getByText("Grimoire campaign question?")).toBeVisible();

    await search.fill("背刺");
    await expect(summary).toHaveText("1 entry");
    await expect(page.getByText("Old general question?")).toBeVisible();
  });
});
