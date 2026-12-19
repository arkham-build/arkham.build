import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { fillSearch } from "./actions";
import { mockApiCalls } from "./mocks";

test.beforeEach(async ({ page }) => {
  await mockApiCalls(page);
  await page.goto("/");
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
});
