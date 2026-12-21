import { type Browser, expect, type Page, test } from "@playwright/test";
import { importDeckFromFile } from "../../shared/actions.ts";
import {
  deleteFolder,
  expandFolder,
  expectDecksInFolder,
  moveSelectedDecks,
  openEditFolder,
  selectDecks,
} from "../../shared/deck-folders.ts";
import {
  reloadAndSyncAccount,
  waitForAccountSync,
} from "../lib/account-sync.ts";
import { login, logout } from "../lib/auth.ts";
import { createAuthenticatedAccount } from "../lib/db.ts";
import { apiUrl } from "../lib/env.ts";

test.describe("account folders", () => {
  test("local deck archive survives logout and login", async ({ page }) => {
    const account = await createAuthenticatedAccount(page);

    await importDeckFromFile(page, "hunch_deck.json", { navigate: "view" });
    await toggleArchiveStatus(page);
    await waitForAccountSync(page);

    await logout(page);
    await login(page, account.email, account.password);
    await expect(page).toHaveURL(/\/$/);
    await waitForAccountSync(page);

    await expectDeckArchived(page, "Le Diamond");
  });

  test("account deck archive syncs across sessions", async ({
    baseURL,
    browser,
    page,
  }) => {
    const account = await createAuthenticatedAccount(page);

    await importDeckFromFile(page, "hunch_deck.json", { navigate: "view" });
    await uploadAccountDeck(page);
    await toggleArchiveStatus(page);
    await waitForAccountSync(page);

    const { context, page2 } = await openLoggedInPage(
      browser,
      baseURL,
      account,
    );
    await waitForAccountSync(page2);
    await expectDeckArchived(page2, "Le Diamond");

    await context.close();
  });

  test("account deck unarchive syncs across sessions", async ({
    baseURL,
    browser,
    page,
  }) => {
    const account = await createAuthenticatedAccount(page);

    await importDeckFromFile(page, "hunch_deck.json", { navigate: "view" });
    await uploadAccountDeck(page);
    await toggleArchiveStatus(page);
    await waitForAccountSync(page);
    await toggleArchiveStatus(page);
    await waitForAccountSync(page);

    const { context, page2 } = await openLoggedInPage(
      browser,
      baseURL,
      account,
    );
    await waitForAccountSync(page2);
    await expectDeckUnarchived(page2, "Le Diamond");

    await context.close();
  });

  test("failed folder saves set sync status to error and recover", async ({
    baseURL,
    browser,
    page,
  }) => {
    const account = await createAuthenticatedAccount(page);

    await importDeckFromFile(page, "hunch_deck.json", { navigate: "view" });
    await uploadAccountDeck(page);
    await waitForAccountSync(page);

    let failedSave = false;
    await page.route(`${apiUrl}/v2/account/folders`, async (route) => {
      if (route.request().method() === "PUT" && !failedSave) {
        failedSave = true;
        await route.abort("failed");
        return;
      }
      await route.continue();
    });

    const saveFailed = page.waitForEvent(
      "requestfailed",
      (request) =>
        request.url() === `${apiUrl}/v2/account/folders` &&
        request.method() === "PUT",
    );
    await clickArchiveToggle(page);
    await saveFailed;
    await expect(
      page.getByTestId("masthead-account-sync-status"),
    ).toHaveAttribute("data-sync-status", "error");

    // Both retries only succeed if the failure kept the last good revision.
    await toggleArchiveStatus(page);
    await toggleArchiveStatus(page);
    await waitForAccountSync(page);

    const { context, page2 } = await openLoggedInPage(
      browser,
      baseURL,
      account,
    );
    await waitForAccountSync(page2);
    await expectDeckArchived(page2, "Le Diamond");

    await context.close();
  });

  test("folder conflicts set sync status and are cleared by reload", async ({
    baseURL,
    browser,
    page,
  }) => {
    const account = await createAuthenticatedAccount(page);

    await importDeckFromFile(page, "hunch_deck.json", { navigate: "view" });
    await uploadAccountDeck(page);
    await waitForAccountSync(page);

    const { context, page2 } = await openLoggedInPage(
      browser,
      baseURL,
      account,
    );
    await waitForAccountSync(page2);
    await openDeck(page2, "Le Diamond");

    await page.bringToFront();
    await toggleArchiveStatus(page);
    await waitForAccountSync(page);

    await page2.bringToFront();
    await toggleArchiveStatus(page2);
    await expect(
      page2.getByTestId("masthead-account-sync-status"),
    ).toHaveAttribute("data-sync-status", "conflict");
    await toggleArchiveStatus(page2);
    await reloadAndSyncAccount(page2);
    await expectDeckArchived(page2, "Le Diamond");

    await context.close();
  });

  test("bulk move to new nested folder syncs across sessions", async ({
    baseURL,
    browser,
    page,
  }) => {
    const account = await createAuthenticatedAccount(page);
    const deckNames = ["Le Diamond", "test_tony"];

    await importAccountDeck(page, "hunch_deck.json");
    await importAccountDeck(page, "faction_select.json");
    await page.goto("/");

    await selectDecks(page, deckNames);
    let saved = waitForFoldersSaved(page);
    await moveSelectedDecks(page, "New folder", { folderName: "Campaign" });
    await saved;

    await expandFolder(page, "Campaign");
    await selectDecks(page, deckNames);
    saved = waitForFoldersSaved(page);
    await moveSelectedDecks(page, "New folder", {
      folderName: "Scenario",
      parentName: "Campaign",
    });
    await saved;
    await waitForAccountSync(page);

    const { context, page2 } = await openLoggedInPage(
      browser,
      baseURL,
      account,
    );
    await waitForAccountSync(page2);

    await expect(page2.getByTestId("collection-folder-Campaign")).toContainText(
      "2 deck",
    );
    await expandFolder(page2, "Campaign");
    await expectDecksInFolder(page2, "Scenario", deckNames);

    await context.close();
  });

  test("folder edit and delete sync across sessions", async ({
    baseURL,
    browser,
    page,
  }) => {
    const account = await createAuthenticatedAccount(page);

    await importAccountDeck(page, "hunch_deck.json");
    await page.goto("/");

    await selectDecks(page, ["Le Diamond"]);
    let saved = waitForFoldersSaved(page);
    await moveSelectedDecks(page, "New folder", { folderName: "Campaign" });
    await saved;

    const modal = await openEditFolder(page, "Campaign");
    await modal.locator('input[name="name"]').fill("Renamed");
    saved = waitForFoldersSaved(page);
    await modal.getByTestId("edit-folder-submit").click();
    await saved;
    await waitForAccountSync(page);

    const { context, page2 } = await openLoggedInPage(
      browser,
      baseURL,
      account,
    );
    await waitForAccountSync(page2);
    await expect(page2.getByTestId("collection-folder-Campaign")).toBeHidden();
    await expectDecksInFolder(page2, "Renamed", ["Le Diamond"]);

    await page.bringToFront();
    saved = waitForFoldersSaved(page);
    await deleteFolder(page, "Renamed");
    await saved;
    await waitForAccountSync(page);

    await page2.bringToFront();
    await reloadAndSyncAccount(page2);
    await expect(page2.getByTestId("collection-folder-Renamed")).toBeHidden();
    await expect(page2.getByTestId("collection-deck-Le Diamond")).toBeVisible();

    await context.close();
  });

  test("bulk delete of account decks syncs across sessions", async ({
    baseURL,
    browser,
    page,
  }) => {
    const account = await createAuthenticatedAccount(page);
    const deckNames = ["Le Diamond", "test_tony"];

    await importAccountDeck(page, "hunch_deck.json");
    await importAccountDeck(page, "faction_select.json");
    await page.goto("/");

    await selectDecks(page, deckNames);
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByTestId("collection-selection-delete").click();
    for (const name of deckNames) {
      await expect(page.getByTestId(`collection-deck-${name}`)).toBeHidden();
    }
    await waitForAccountSync(page);

    const { context, page2 } = await openLoggedInPage(
      browser,
      baseURL,
      account,
    );
    await waitForAccountSync(page2);
    await expect(page2.getByText("Collection empty")).toBeVisible();

    await context.close();
  });
});

async function toggleArchiveStatus(page: Page) {
  const response = page.waitForResponse(
    (response) =>
      response.url() === `${apiUrl}/v2/account/folders` &&
      response.request().method() === "PUT",
  );

  await clickArchiveToggle(page);
  await response;
}

async function clickArchiveToggle(page: Page) {
  await page.getByTestId("view-more-actions").click();
  await page.getByTestId("view-archive").click();
  await page.getByTestId("view-more-actions").press("Escape");
}

function waitForFoldersSaved(page: Page) {
  return page.waitForResponse(
    (response) =>
      response.url() === `${apiUrl}/v2/account/folders` &&
      response.request().method() === "PUT",
  );
}

async function importAccountDeck(page: Page, deckPath: string) {
  await importDeckFromFile(page, deckPath, { navigate: "view" });
  await uploadAccountDeck(page);
}

async function uploadAccountDeck(page: Page) {
  const response = page.waitForResponse(
    (response) =>
      response.url() === `${apiUrl}/v2/account/decks` &&
      response.request().method() === "POST",
  );

  await page.getByTestId("view-more-actions").click();
  await page.getByTestId("view-upload-account").click();
  await response;
}

async function openDeck(page: Page, deckName: string) {
  await page.goto("/");
  await page
    .getByTestId(`collection-deck-${deckName}`)
    .getByTestId("deck-summary-title")
    .click({ force: true });
  await expect(page).toHaveURL(/\/deck\/view/);
}

async function expectDeckArchived(page: Page, deckName: string) {
  await page.goto("/");
  const folder = page.getByTestId("collection-folder-Archive");
  await expect(folder).toBeVisible();
  await folder.click();
  await expect(page.getByTestId(`collection-deck-${deckName}`)).toBeVisible();
}

async function expectDeckUnarchived(page: Page, deckName: string) {
  await page.goto("/");
  await expect(page.getByTestId("collection-folder-Archive")).not.toBeVisible();
  await expect(page.getByTestId(`collection-deck-${deckName}`)).toBeVisible();
}

async function openLoggedInPage(
  browser: Browser,
  baseURL: string | undefined,
  account: Awaited<ReturnType<typeof createAuthenticatedAccount>>,
) {
  const context = await browser.newContext({ baseURL });
  const page2 = await context.newPage();
  await login(page2, account.email, account.password);
  await expect(page2).toHaveURL(/\/$/);
  return { context, page2 };
}
