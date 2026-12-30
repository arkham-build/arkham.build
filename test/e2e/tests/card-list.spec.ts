import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { fillSearch } from "../../shared/actions";
import { mockApiCalls } from "./mocks";

test.beforeEach(async ({ page }) => {
  await mockApiCalls(page);
  await page.goto("/?view=browse");
});

async function showScans(page: Page) {
  await page.getByTestId("card-list-config").click();
  await page.getByText("Scans", { exact: true }).click();
}

async function expectScanColumns(page: Page, columns: number) {
  const firstRow = page
    .locator('[data-component="card-group-item"]')
    .first()
    .locator("..");

  await expect(firstRow).toHaveCSS("--columns", String(columns));

  await expect
    .poll(() =>
      firstRow.evaluate(
        (row) => getComputedStyle(row).gridTemplateColumns.split(" ").length,
      ),
    )
    .toBe(columns);
}

async function copyShareUrl(page: Page) {
  await page.getByTestId("search-share").filter({ visible: true }).click();
  return page.evaluate(() => navigator.clipboard.readText());
}

test.describe("card list", () => {
  test("limit and persist scan columns", async ({ page }) => {
    await showScans(page);

    const slider = page.getByRole("slider", { name: "Max. scans per columns" });
    await slider.focus();
    await slider.press("Home");
    await slider.press("ArrowRight");

    await expectScanColumns(page, 2);

    await page.reload();
    await showScans(page);

    await expectScanColumns(page, 2);
  });

  test("flip scans with the f hotkey", async ({ page }) => {
    await showScans(page);
    await page.keyboard.press("Escape");
    await fillSearch(page, "Roland Banks");
    await page.getByTestId("search-input").press("Escape");

    const front = page.getByRole("img", { name: "Scan of 01001", exact: true });
    const back = page.getByRole("img", { name: "Scan of 01001b", exact: true });

    await expect(front).toBeVisible();
    await expect(back).toHaveCount(0);

    await page.keyboard.press("f");

    await expect(back).toBeVisible();
    await expect(front).toHaveCount(0);

    await page.keyboard.press("f");

    await expect(front).toBeVisible();
    await expect(back).toHaveCount(0);
  });

  test("import a deck by pasting it", async ({ context, page }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    const deckJson = await readFile(
      path.join(
        import.meta.dirname,
        "../../fixtures/decks/validation/base_case.json",
      ),
      "utf8",
    );
    const deckName = JSON.parse(deckJson).name;

    await expect(page.getByTestId("collection-create-deck")).toBeVisible();
    await expect(page.getByTestId("collection-deck")).toHaveCount(0);

    await page.evaluate(
      (text) => navigator.clipboard.writeText(text),
      deckJson,
    );
    await page.keyboard.press("ControlOrMeta+V");

    await expect(page.getByTestId(`collection-deck-${deckName}`)).toBeVisible();
    await expect(page.getByTestId("collection-deck")).toHaveCount(1);
  });

  test.describe("search sharing", () => {
    test.beforeEach(async ({ context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    });

    test("share the query and search flags", async ({ page }) => {
      const cardCount = page.getByTestId("cardlist-count").first();
      await fillSearch(page, "elder sign");
      const nameOnlyCount = await cardCount.innerText();
      await page.getByTestId("search-game-text").click();
      await expect(cardCount).not.toHaveText(nameOnlyCount);
      const count = await cardCount.innerText();

      const shareUrl = await copyShareUrl(page);
      await page.goto(shareUrl);

      await expect(page.getByTestId("search-input")).toHaveValue("elder sign");
      await page.getByTestId("search-input").focus();
      await expect(
        page.getByRole("checkbox", { name: "Game text", exact: true }),
      ).toBeChecked();
      await expect(cardCount).toHaveText(count);
    });

    test("share the display mode when matching it", async ({ page }) => {
      const scans = page.locator('[data-component="card-group-item"]');
      await showScans(page);
      await page.keyboard.press("Escape");
      await fillSearch(page, "elder sign");

      const defaultUrl = await copyShareUrl(page);
      await page.getByTestId("search-share-match-display-mode").click();
      await page.getByRole("button", { name: "Copy to clipboard" }).click();
      const matchingUrl = await page.evaluate(() =>
        navigator.clipboard.readText(),
      );

      await page.goto(defaultUrl);
      await expect(page.getByTestId("search-input")).toHaveValue("elder sign");
      await expect(page.getByTestId(/^listcard-\d/).first()).toBeVisible();
      await expect(scans).toHaveCount(0);

      await page.goto(matchingUrl);
      await expect(page.getByTestId("search-input")).toHaveValue("elder sign");
      await expect(scans.first()).toBeVisible();
    });

    test("open the card when the shared query matches one card", async ({
      page,
    }) => {
      await fillSearch(page, "Practice Makes Perfect");

      await page.goto(await copyShareUrl(page));

      await expect(page).toHaveURL(/\/card\/06197$/);
    });
  });
});
