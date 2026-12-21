import { expect, type Page } from "@playwright/test";

export async function deleteFolder(page: Page, folderName: string) {
  page.once("dialog", (dialog) => dialog.accept());

  const folder = page.getByTestId(`collection-folder-${folderName}`);
  await folder.hover();
  await folder.getByTestId("folder-more-actions").click();
  await page.getByTestId("folder-action-delete").click();

  await expect(folder).toBeHidden();
}

export async function openEditFolder(page: Page, folderName: string) {
  const folder = page.getByTestId(`collection-folder-${folderName}`);
  await folder.hover();
  await folder.getByTestId("folder-more-actions").click();
  await page.getByTestId("folder-action-edit").click();

  const modal = page.getByTestId("edit-folder-modal");
  await expect(modal).toBeVisible();
  return modal;
}

export async function selectDecks(page: Page, names: string[]) {
  for (const name of names) {
    const deck = page.getByTestId(`collection-deck-${name}`);
    await deck.hover();
    await deck.getByTestId(/^collection-select-deck:/).click();
  }

  await expect(page.getByTestId("collection-selection-actions")).toContainText(
    `${names.length} selected`,
  );
}

export async function moveSelectedDecks(
  page: Page,
  target: string,
  { folderName, parentName }: { folderName?: string; parentName?: string } = {},
) {
  await page.getByTestId("collection-selection-move").click();

  const modal = page.getByTestId("move-decks-modal");
  await modal.getByTestId(`move-target-${target}`).click();
  if (folderName) await modal.locator('input[name="name"]').fill(folderName);
  if (parentName) {
    await modal.locator('select[name="parent"]').selectOption({
      label: parentName,
    });
  }
  await modal.getByTestId("move-submit").click();

  await expect(modal).toBeHidden();
  await expect(page.getByTestId("collection-selection-actions")).toBeHidden();
}

export async function expandFolder(page: Page, folderName: string) {
  await page
    .getByTestId(`collection-folder-${folderName}`)
    .getByRole("button", { name: folderName, exact: true })
    .click();
}

export async function expectDecksInFolder(
  page: Page,
  folderName: string,
  names: string[],
) {
  const folder = page.getByTestId(`collection-folder-${folderName}`);
  await expect(folder).toContainText(`${names.length} deck`);

  for (const name of names) {
    await expect(page.getByTestId(`collection-deck-${name}`)).toBeHidden();
  }

  await expandFolder(page, folderName);

  for (const name of names) {
    await expect(page.getByTestId(`collection-deck-${name}`)).toBeVisible();
  }
}
