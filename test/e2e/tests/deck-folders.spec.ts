import { expect, type Page, test } from "@playwright/test";
import { importDeckFromFile, upgradeDeck } from "../../shared/actions";
import {
  deleteFolder,
  expandFolder,
  expectDecksInFolder,
  moveSelectedDecks,
  openEditFolder,
  selectDecks,
} from "../../shared/deck-folders";
import { mockApiCalls } from "./mocks";

const deckNames = ["Le Diamond", "test_tony"];

test.beforeEach(async ({ page }) => {
  await mockApiCalls(page);
  await importDeckFromFile(page, "hunch_deck.json");
  await importDeckFromFile(page, "faction_select.json");
});

test.describe("deck folders", () => {
  test("move selected decks to archive", async ({ page }) => {
    await selectDecks(page, deckNames);
    await moveSelectedDecks(page, "Archive");

    await expectDecksInFolder(page, "Archive", deckNames);
  });

  test("move selected decks to no folder", async ({ page }) => {
    await selectDecks(page, deckNames);
    await moveSelectedDecks(page, "Archive");
    await expandFolder(page, "Archive");

    await selectDecks(page, deckNames);
    await moveSelectedDecks(page, "No folder");

    await expect(page.getByTestId("collection-folder-Archive")).toBeHidden();
    for (const name of deckNames) {
      await expect(page.getByTestId(`collection-deck-${name}`)).toBeVisible();
    }
  });

  test("move selected decks to new folder", async ({ page }) => {
    await selectDecks(page, deckNames);
    await moveSelectedDecks(page, "New folder", { folderName: "Campaign" });

    await expectDecksInFolder(page, "Campaign", deckNames);
  });

  test("move selected deck to new nested folder", async ({ page }) => {
    await createNestedFolders(page);

    await expect(page.getByTestId("collection-folder-Campaign")).toContainText(
      "2 decks",
    );
    await expect(page.getByTestId("collection-folder-Scenario")).toBeHidden();

    await expandFolder(page, "Campaign");
    await expect(page.getByTestId("collection-folder-Scenario")).toBeVisible();
    await expect(page.getByTestId("collection-deck-Le Diamond")).toBeVisible();
    await expect(page.getByTestId("collection-deck-test_tony")).toBeHidden();

    await expandFolder(page, "Scenario");
    await expect(page.getByTestId("collection-deck-test_tony")).toBeVisible();
  });

  test("delete nested folder moves its decks to the parent", async ({
    page,
  }) => {
    await createNestedFolders(page);
    await expandFolder(page, "Campaign");

    await deleteFolder(page, "Scenario");

    await expect(page.getByTestId("collection-folder-Campaign")).toContainText(
      "2 decks",
    );
    await expect(page.getByTestId("collection-deck-test_tony")).toBeVisible();

    await expandFolder(page, "Campaign");
    await expect(page.getByTestId("collection-deck-test_tony")).toBeHidden();
  });

  test("delete first level folder moves its decks to the root", async ({
    page,
  }) => {
    await selectDecks(page, deckNames);
    await moveSelectedDecks(page, "New folder", { folderName: "Campaign" });

    await deleteFolder(page, "Campaign");

    for (const name of deckNames) {
      await expect(page.getByTestId(`collection-deck-${name}`)).toBeVisible();
    }
  });

  test("delete folder moves its subfolders up one level", async ({ page }) => {
    await createNestedFolders(page);

    await deleteFolder(page, "Campaign");

    await expect(page.getByTestId("collection-folder-Scenario")).toBeVisible();
    await expect(page.getByTestId("collection-deck-Le Diamond")).toBeVisible();
    await expectDecksInFolder(page, "Scenario", ["test_tony"]);
  });

  test("edit folder name, color and parent", async ({ page }) => {
    await selectDecks(page, ["Le Diamond"]);
    await moveSelectedDecks(page, "New folder", { folderName: "Campaign" });
    await selectDecks(page, ["test_tony"]);
    await moveSelectedDecks(page, "New folder", { folderName: "Side" });

    const modal = await openEditFolder(page, "Side");
    await modal.locator('input[name="name"]').fill("Standalone");
    await modal.locator("label", { has: page.getByLabel("red-400") }).click();
    await modal.locator('select[name="parent"]').selectOption({
      label: "Campaign",
    });
    await modal.getByTestId("folder-submit").click();
    await expect(modal).toBeHidden();

    await expect(page.getByTestId("collection-folder-Side")).toBeHidden();
    await expect(page.getByTestId("collection-folder-Campaign")).toContainText(
      "2 deck",
    );

    await expandFolder(page, "Campaign");
    const folder = page.getByTestId("collection-folder-Standalone");
    await expect(folder).toHaveAttribute(
      "style",
      /--folder-tint: [^;]*#ff6568/,
    );
    await expectDecksInFolder(page, "Standalone", ["test_tony"]);
  });

  test("edit folder excludes itself and its subfolders as parent", async ({
    page,
  }) => {
    await createNestedFolders(page);

    const modal = await openEditFolder(page, "Campaign");
    await expect(modal.locator('select[name="parent"] option')).toHaveText([
      "No folder",
      "Archive",
    ]);
  });

  test("move selected decks to new folder in archive", async ({ page }) => {
    await selectDecks(page, deckNames);
    await moveSelectedDecks(page, "New folder", {
      folderName: "Season",
      parentName: "Archive",
    });

    await expect(page.getByTestId("collection-folder-Archive")).toContainText(
      "2 decks",
    );
    await expandFolder(page, "Archive");
    await expectDecksInFolder(page, "Season", deckNames);
  });

  test("deck in archive subfolder can be unarchived", async ({ page }) => {
    await selectDecks(page, ["Le Diamond"]);
    await moveSelectedDecks(page, "New folder", {
      folderName: "Season",
      parentName: "Archive",
    });

    await expandFolder(page, "Archive");
    await expandFolder(page, "Season");
    await page
      .getByTestId("collection-deck-Le Diamond")
      .getByTestId("deck-summary-title")
      .click({ force: true });
    await expect(page).toHaveURL(/\/deck\/view/);

    const archiveAction = page.getByTestId("view-archive");
    await page.getByTestId("view-more-actions").click();
    await expect(archiveAction).toContainText("Unarchive deck");
    await archiveAction.click();

    await page.getByTestId("view-more-actions").click();
    await expect(archiveAction).toContainText("Archive deck");
  });

  test("select all selects every visible deck", async ({ page }) => {
    await selectDecks(page, ["Le Diamond"]);
    await page.getByTestId("collection-select-all").click();

    await expect(
      page.getByTestId("collection-selection-actions"),
    ).toContainText("2 selected");
  });

  test("selection persists across searches", async ({ page }) => {
    const search = page.getByTestId("deck-search-input");

    await search.fill("Le Diamond");
    await expect(page.getByTestId("collection-deck-test_tony")).toBeHidden();
    await selectDecks(page, ["Le Diamond"]);

    await search.fill("test_tony");
    await expect(page.getByTestId("collection-deck-Le Diamond")).toBeHidden();
    const deck = page.getByTestId("collection-deck-test_tony");
    await deck.hover();
    await deck.getByTestId(/^collection-select-deck:/).click();

    await expect(
      page.getByTestId("collection-selection-actions"),
    ).toContainText("2 selected (1 hidden)");

    let confirmMessage = "";
    page.once("dialog", (dialog) => {
      confirmMessage = dialog.message();
      return dialog.dismiss();
    });
    await page.getByTestId("collection-selection-delete").click();
    expect(confirmMessage).toContain(
      "1 of them is hidden by the current filters.",
    );

    await moveSelectedDecks(page, "Archive");
    await search.clear();

    await expectDecksInFolder(page, "Archive", deckNames);
  });

  test("delete selected decks", async ({ page }) => {
    await selectDecks(page, deckNames);

    page.once("dialog", (dialog) => dialog.dismiss());
    await page.getByTestId("collection-selection-delete").click();
    for (const name of deckNames) {
      await expect(page.getByTestId(`collection-deck-${name}`)).toBeVisible();
    }

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByTestId("collection-selection-delete").click();
    for (const name of deckNames) {
      await expect(page.getByTestId(`collection-deck-${name}`)).toBeHidden();
    }
  });

  test("upgraded deck stays in its folder", async ({ page }) => {
    await openDeck(page, "Le Diamond");
    await upgradeDeck(page);

    await page.goto("/");
    await selectDecks(page, ["Le Diamond"]);
    await moveSelectedDecks(page, "New folder", { folderName: "Campaign" });

    await openDeck(page, "Le Diamond", "Campaign");
    await upgradeDeck(page);

    await page.goto("/");
    await expectDecksInFolder(page, "Campaign", ["Le Diamond"]);
  });
});

async function openDeck(page: Page, deckName: string, folderName?: string) {
  await page.goto("/");
  if (folderName) await expandFolder(page, folderName);

  await page
    .getByTestId(`collection-deck-${deckName}`)
    .getByTestId("deck-summary-title")
    .click({ force: true });
  await expect(page).toHaveURL(/\/deck\/view/);
}

async function createNestedFolders(page: Page) {
  await selectDecks(page, ["Le Diamond"]);
  await moveSelectedDecks(page, "New folder", { folderName: "Campaign" });

  await selectDecks(page, ["test_tony"]);
  await moveSelectedDecks(page, "New folder", {
    folderName: "Scenario",
    parentName: "Campaign",
  });
}
