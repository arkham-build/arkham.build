import test, { expect, type Locator, type Page } from "@playwright/test";
import {
  defaultScreenshotMask,
  importDeck,
  importDeckFromFile,
  waitForImagesLoaded,
} from "../../shared/actions";
import { mockApiCalls } from "./mocks";

test.beforeEach(async ({ page }) => {
  await mockApiCalls(page);
});

async function importStandardDeck(page: Page) {
  await importDeck(page);

  const deckNode = page.getByTestId("collection-deck");
  await deckNode.click();
  await expect(page).toHaveURL(/\/deck\/view/);
}

async function drawAllCards(simulator: Locator) {
  const drawn = simulator
    .getByTestId("draw-simulator-drawn")
    .locator(":scope > li");

  let count = 0;
  while (true) {
    await simulator.getByRole("button", { name: "5", exact: true }).click();
    const next = await drawn.count();
    if (next === count) return count;
    count = next;
  }
}

function prepareScreenshot(page: Page) {
  return page.evaluate(() => {
    document.querySelectorAll("[data-testid='toast']").forEach((element) => {
      if (element instanceof HTMLElement) element.style.display = "none";
    });

    const tabsList = document.querySelector("[data-testid=tabs-list]");
    if (tabsList instanceof HTMLElement) tabsList.style.display = "none";

    const layout = document.querySelector("[data-testid='app-layout']");
    if (layout instanceof HTMLElement) {
      layout.style.height = "auto";
      layout.style.overflow = "visible";
      layout.style.minHeight = "100vh";
    }
  });
}

test.describe("deck view", () => {
  test("render deck metadata", async ({ page }) => {
    await importStandardDeck(page);

    await expect(page.getByTestId("deck-details-xp")).toContainText(
      "XP required31",
    );
    await expect(page.getByTestId("deck-details-taboo")).toContainText(
      "Taboo list2.1",
    );
    await expect(page.getByTestId("deck-tags")).toBeVisible();

    await expect(page.getByTestId("deck-details-deck-size")).toContainText(
      "Deck size30 (37 total)",
    );

    await expect(page.getByTestId("view-title")).toContainText(
      "Kōhaku, Fifty Shades of Blurse|FHV Intro|Deck Guide",
    );
  });

  test("render deck card list", async ({ page }) => {
    await importStandardDeck(page);

    await expect(page.getByTestId("view-decklist")).toBeVisible();
    await waitForImagesLoaded(page);

    await prepareScreenshot(page);
    await expect(page.getByTestId("view-decklist")).toHaveScreenshot({
      mask: defaultScreenshotMask(page),
    });
  });

  test("render deck investigator", async ({ page }) => {
    await importStandardDeck(page);
    await expect(page.getByTestId("deck-investigator-front")).toBeVisible();
  });

  test("checklist (list mode)", async ({ page }) => {
    await importStandardDeck(page);

    const checklistToggle = page.getByRole("button", {
      name: "Checklist",
      exact: true,
    });
    await checklistToggle.click();

    const firstCopy = page.getByRole("checkbox", {
      name: "Mark Gabriel Carillo (1/2) as collected",
      exact: true,
    });
    const secondCopy = page.getByRole("checkbox", {
      name: "Mark Gabriel Carillo (2/2) as collected",
      exact: true,
    });

    await expect(firstCopy).not.toBeChecked();
    await expect(secondCopy).not.toBeChecked();

    await page.locator("label").filter({ has: secondCopy }).click();

    await expect(firstCopy).toBeChecked();
    await expect(secondCopy).toBeChecked();

    await page.getByRole("button", { name: "Clear", exact: true }).click();

    await expect(firstCopy).not.toBeChecked();
    await expect(secondCopy).not.toBeChecked();
  });

  test("checklist (scans mode)", async ({ page }) => {
    await importStandardDeck(page);

    await page.getByRole("button", { name: "Scans", exact: true }).click();
    await page.getByRole("button", { name: "Checklist", exact: true }).click();

    const cardToggle = page.getByRole("button", {
      name: "Mark Gabriel Carillo as collected",
      exact: true,
    });

    await expect(cardToggle).toHaveAttribute("aria-pressed", "false");

    await cardToggle.click();
    await expect(cardToggle).toHaveAttribute("aria-pressed", "false");

    await cardToggle.click();
    await expect(cardToggle).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(cardToggle).toHaveAttribute("aria-pressed", "false");
  });

  test("checklist includes bonded cards", async ({ page }) => {
    await importDeckFromFile(page, "bonded.json", {
      navigate: "view",
    });

    await page.getByRole("button", { name: "Checklist", exact: true }).click();

    const firstCopy = page.getByRole("checkbox", {
      name: "Mark Soothing Melody (1/3) as collected",
      exact: true,
    });
    const thirdCopy = page.getByRole("checkbox", {
      name: "Mark Soothing Melody (3/3) as collected",
      exact: true,
    });

    await expect(firstCopy).not.toBeChecked();
    await page.locator("label").filter({ has: thirdCopy }).click();
    await expect(firstCopy).toBeChecked();
    await expect(thirdCopy).toBeChecked();
  });

  test("render bonded cards in relations", async ({ page }) => {
    await importDeckFromFile(page, "bonded.json", {
      navigate: "view",
    });

    await expect(
      page.getByTestId("listcard-06113").getByTestId("quantity-value"),
    ).toHaveText("1");

    await expect(
      page.getByTestId("listcard-05314").getByTestId("quantity-value"),
    ).toHaveText("3");

    await expect(
      page.getByTestId("listcard-05314").getByTestId("quantity-value"),
    ).toHaveText("3");

    await page
      .getByTestId("listcard-05314")
      .getByTestId("listcard-title")
      .click();

    await expect(
      page.getByTestId("card-modal-quantities-main"),
    ).not.toBeVisible();

    await expect(
      page
        .getByTestId("card-modal-quantities-bonded")
        .getByTestId("quantity-value"),
    ).toHaveText("3");
  });

  test("render ignore_deck_limit_slots markers", async ({ page }) => {
    await importDeckFromFile(page, "validation/parallel_agnes.json", {
      navigate: "view",
    });

    await expect(
      page.getByTestId("listcard-10102").getByTestId("quantity-value"),
    ).toHaveText("2");

    await expect(
      page.getByTestId("listcard-06201").getByTestId("quantity-value"),
    ).toHaveText("2");

    await expect(
      page.getByTestId("listcard-06201").getByTestId("listcard-ignored"),
    ).toBeVisible();

    await page
      .getByTestId("listcard-06201")
      .getByTestId("listcard-title")
      .click();

    await expect(page.getByTestId("card-modal-quantities-main")).toHaveText(
      "2",
    );

    await expect(
      page
        .getByTestId("card-modal-quantities-ignored")
        .getByTestId("quantity-value"),
    ).toHaveText("2");
  });

  test("render forbidden cards", async ({ page }) => {
    await importDeckFromFile(page, "bonded.json", {
      navigate: "view",
    });

    await expect(page.getByTestId("listcard-54002")).toHaveClass(/forbidden/);
  });

  test("render customizable cards with options", async ({ page }) => {
    await importDeckFromFile(page, "validation/customizable_level.json", {
      navigate: "view",
    });

    await page
      .getByTestId("listcard-09040")
      .getByTestId("listcard-title")
      .click();

    await expect(
      page.getByTestId("card-modal").getByTestId("card-text"),
    ).toHaveText(/Heal 2 horror./);
    await expect(
      page.getByTestId("card-modal").getByTestId("card-text"),
    ).not.toHaveText(/Heal 2 damage./);

    await expect(page.getByTestId("customizations-editor")).toBeVisible();

    await expect(page.getByTestId("customization-0-xp-0")).not.toBeChecked();
    await expect(page.getByTestId("customization-1-xp-0")).toBeChecked();

    await page.getByTestId("card-modal").press("Escape");

    await page
      .getByTestId("listcard-09021")
      .getByTestId("listcard-title")
      .click();

    const cardHealth = page
      .getByTestId("card-modal")
      .getByTestId("card-health");

    await expect(cardHealth.getByTestId("health")).toHaveAttribute(
      "data-value",
      "4",
    );
    await expect(cardHealth.getByTestId("sanity")).toHaveAttribute(
      "data-value",
      "2",
    );
  });

  test("render parallel investigators", async ({ page }) => {
    await importDeckFromFile(page, "validation/parallel_wendy.json", {
      navigate: "view",
    });

    await page.getByTestId("deck-investigator-back-toggle").click();

    await expect(
      page.getByTestId("deck-investigator-front").getByTestId("card-text"),
    ).toHaveText(/Add Tidal Memento/);

    await expect(
      page.getByTestId("deck-investigator-back").getByTestId("card-text"),
    ).toHaveText(/choose both and gain/);
  });

  test("render transformed investigators", async ({ page }) => {
    await importDeckFromFile(page, "ythian.json", {
      navigate: "view",
    });

    await expect(page.getByTestId("card-name")).toContainText(
      "Body of a Yithian",
    );

    await expect(
      page.getByTestId("listcard-01087").getByTestId("quantity-value"),
    ).toBeVisible();

    await expect(
      page.getByTestId("listcard-01087").getByTestId("quantity-increment"),
    ).not.toBeVisible();
  });

  test("render option_select selections", async ({ page }) => {
    await importDeckFromFile(page, "validation/parallel_wendy.json", {
      navigate: "view",
    });

    await page.getByTestId("deck-investigator-back-toggle").click();

    await expect(
      page
        .getByTestId("deck-details-selection-option_selected")
        .getByTestId("deck-details-label"),
    ).toHaveText("Trait Choice");

    await expect(
      page
        .getByTestId("deck-details-selection-option_selected")
        .getByTestId("deck-details-value"),
    ).toHaveText("Blessed and Cursed");
  });

  test("show deck notes", async ({ page }) => {
    await importStandardDeck(page);
    await page.getByTestId("tab-notes").click();
    await expect(page.getByTestId("description-content")).toBeVisible();
  });

  test("show deck investigator back", async ({ page }) => {
    await importStandardDeck(page);
    await expect(page.getByTestId("deck-investigator-back")).not.toBeVisible();
    await page.getByTestId("deck-investigator-back-toggle").click();
    await expect(page.getByTestId("deck-investigator-back")).toBeVisible();
  });

  test("open deck editor", async ({ page }) => {
    await importStandardDeck(page);

    await page.getByTestId("view-edit").click();
    await expect(page).toHaveURL(/\/deck\/edit/);
  });

  test("delete deck", async ({ page }) => {
    await importStandardDeck(page);

    page.on("dialog", (dialog) => dialog.accept());
    await page.getByTestId("view-more-actions").click();
    await page.getByTestId("view-delete").click();

    await expect(page).toHaveURL(/\//);
    await expect(page.getByTestId("collection-deck")).not.toBeVisible();
    await expect(page.getByTestId("collection-empty")).toBeVisible();
  });

  test("duplicate deck", async ({ page }) => {
    await importStandardDeck(page);

    await page.getByTestId("view-more-actions").click();
    await page.getByTestId("view-duplicate").click();
    await expect(page.getByTestId("view-title")).toContainText("(Copy)");

    // TODO: why does `page.goto("/")` show a spinner? maybe we have a race condition with init logic.
    await page.getByTestId("masthead-logo").click();

    await expect(page.getByTestId("collection-deck").first()).toBeVisible();
    expect(await page.getByTestId("collection-deck").all()).toHaveLength(2);
  });

  test("export deck (JSON)", async ({ page }) => {
    await importStandardDeck(page);

    const downloadPromise = page.waitForEvent("download");

    await page.getByTestId("view-more-actions").click();
    await page.getByTestId("view-export-json").click();

    const download = await downloadPromise;

    const fail = await download.failure();
    expect(fail).toBe(null);
  });

  test("export deck (markdown)", async ({ page }) => {
    await importStandardDeck(page);

    const downloadPromise = page.waitForEvent("download");

    await page.getByTestId("view-more-actions").click();
    await page.getByTestId("view-export-text").click();

    const download = await downloadPromise;

    const fail = await download.failure();
    expect(fail).toBe(null);
  });

  test("prefill upgrade xp from url", async ({ page }) => {
    await importStandardDeck(page);
    await page.goto(`${page.url()}?upgrade_xp=666`);
    await expect(page.getByTestId("upgrade-xp")).toHaveValue("666");
  });

  test("open card modal", async ({ page }) => {
    await importStandardDeck(page);

    const cardTitle = page
      .getByTestId("listcard-10104")
      .getByTestId("listcard-title");

    await cardTitle.hover();
    await expect(page.getByTestId("card-tooltip")).toBeVisible();
    await cardTitle.click();

    await expect(page.getByTestId("card-modal")).toBeVisible();
  });

  test("closing card modal via backdrop does not select content", async ({
    page,
  }) => {
    await importStandardDeck(page);

    await page
      .getByTestId("listcard-10104")
      .getByTestId("listcard-title")
      .click();

    const modal = page.getByTestId("card-modal");
    await expect(modal).toBeVisible();

    const modalBounds = await modal.boundingBox();
    if (!modalBounds) throw new Error("Card modal has no bounding box");

    await page.evaluate(() => window.getSelection()?.removeAllRanges());
    await page.mouse.move(modalBounds.x + 1, modalBounds.y + 300);
    await page.mouse.down({ clickCount: 2 });
    await page.mouse.up({ clickCount: 2 });

    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(
      "",
    );
    await expect(modal).not.toBeVisible();
  });

  test("open deck investigator modal", async ({ page }) => {
    await importStandardDeck(page);
    await page
      .getByTestId("deck-investigator-front")
      .getByTestId("card-name-inner")
      .click();
    await expect(page.getByTestId("investigator-modal")).toBeVisible();
  });

  test("open card modal from deck investigator", async ({ page }) => {
    await importStandardDeck(page);
    await page
      .getByTestId("deck-investigator-front")
      .getByTestId("card-name-inner")
      .click();
    await page
      .getByTestId("cardset-requiredCards")
      .getByTestId("listcard-10013")
      .getByTestId("listcard-title")
      .click();
    await expect(page.getByTestId("investigator-modal")).not.toBeVisible();
    await expect(page.getByTestId("card-modal")).toBeVisible();
  });

  test("limited slots in deck investigator", async ({ page }) => {
    await importDeckFromFile(page, "validation/dunwich.json", {
      navigate: "view",
    });

    await page
      .getByTestId("deck-investigator-front")
      .getByTestId("card-name-inner")
      .click();

    await expect(
      page.getByTestId("investigator-modal").getByTestId("limited-card-group"),
    ).toBeVisible();
  });

  test("limited slots in deck tools", async ({ page }) => {
    await importDeckFromFile(page, "validation/dunwich.json", {
      navigate: "view",
    });
    await page.getByRole("tab", { name: "Tools" }).click();

    await expect(page.getByTestId("limited-card-group")).toBeVisible();
  });

  test("attach skills with ancestral knowledge in the draw simulator", async ({
    page,
  }) => {
    await importDeckFromFile(page, "validation/ancestral_knowledge.json", {
      navigate: "view",
    });
    await page.getByRole("tab", { name: "Tools" }).click();

    const simulator = page.getByTestId("draw-simulator");
    const drawableCount = await drawAllCards(simulator);
    await simulator.getByRole("button", { name: "Reset" }).click();

    await simulator.getByTestId("draw-simulator-ancestral-knowledge").click();
    await expect(
      page
        .getByTestId("draw-simulator-ancestral-knowledge-cards")
        .locator(":scope > li"),
    ).toHaveCount(5);

    expect(await drawAllCards(simulator)).toBe(drawableCount - 5);
  });

  test("mixed parallel sides in modal", async ({ page }) => {
    await importDeckFromFile(page, "validation/parallel_wendy.json", {
      navigate: "edit",
    });
    await page.getByTestId("editor-tab-config").click();

    await page.getByTestId("meta-investigator-front").selectOption("01005");

    await page.getByTestId("editor-save").click();

    await page
      .getByTestId("deck-investigator-front")
      .getByTestId("card-name-inner")
      .click();

    expect(
      await page
        .getByTestId("card-face")
        .getByTestId("card-scan")
        .getByRole("img")
        .getAttribute("src"),
    ).toContain("01005");

    expect(
      await page
        .getByTestId("card-back")
        .getByTestId("card-scan")
        .getByRole("img")
        .getAttribute("src"),
    ).toContain("90037");
  });

  test("attachable cards in modal", async ({ page }) => {
    await importDeckFromFile(page, "hunch_deck.json", {
      navigate: "view",
    });

    await page
      .getByTestId("deck-investigator-front")
      .getByTestId("card-name-inner")
      .click();

    await expect(
      page.getByTestId("investigator-modal").getByTestId("limited-card-group"),
    ).toHaveScreenshot({
      mask: [
        page.getByTestId("investigator-modal").getByTestId("card-thumbnail"),
      ],
    });
  });
});

test.describe("quick edit title and tags", () => {
  test("quick edit title", async ({ page }) => {
    await importStandardDeck(page);
    await page.getByTestId("name-edit-trigger").click();

    await page
      .getByTestId("name-edit-name")
      .fill("Kōhaku, Fifty Shades of Blurse|FHV Intro");

    await page.getByTestId("name-edit-submit").click();

    await expect(page.getByTestId("view-title")).toContainText(
      "Kōhaku, Fifty Shades of Blurse|FHV Intro 1.1",
    );
  });

  test("quick edit tags", async ({ page }) => {
    await importStandardDeck(page);
    await page.getByTestId("name-edit-trigger").click();
    await page.getByTestId("name-edit-tags").dblclick();

    await page
      .getByTestId("name-edit-tags")
      .fill("solo multiplayer theme advanced");
    await page.getByTestId("name-edit-submit").click();

    await expect(
      page.getByTestId("view-tags").getByRole("listitem"),
    ).toHaveText([
      "Device",
      "Legacy",
      "solo",
      "multiplayer",
      "theme",
      "advanced",
    ]);
  });

  test("quick edit title w/ outstanding edits", async ({ page }) => {
    await importStandardDeck(page);
    await page.getByTestId("view-edit").click();
    await page
      .getByTestId("editor-tabs-slots")
      .getByTestId("listcard-10013")
      .getByTestId("quantity-decrement")
      .click();
    await page.goBack();
    await page.getByTestId("name-edit-trigger").click();
    await page.getByTestId("name-edit-name").click();
    await page.getByTestId("name-edit-name").fill("Kōhaku");
    await page.getByTestId("name-edit-submit").click();
    await page.getByTestId("view-edit").click();
    await expect(page.getByTestId("toast")).toHaveCount(1);
    await expect(page.getByTestId("toast")).toContainText(
      "Unsaved changes were restored.",
    );
    await expect(
      page
        .getByTestId("editor-tabs-slots")
        .getByTestId("listcard-10013")
        .getByTestId("quantity-value"),
    ).toContainText("0");
  });

  test("navigate between card modals", async ({ page }) => {
    await importStandardDeck(page);

    await page
      .getByTestId("listcard-10013")
      .getByTestId("listcard-title")
      .click();

    await page.getByTestId("card-modal-next-card").click();

    await expect(
      page
        .getByTestId("card-modal")
        .getByTestId("card-face")
        .getByTestId("card-name-inner")
        .getByText("The Key of Solomon"),
    ).toBeVisible();

    await page.mouse.move(0, 0);
    await page.getByTestId("modal-close").click();

    await page
      .getByTestId("listcard-01000")
      .getByTestId("listcard-title")
      .click();

    await page.getByTestId("card-modal-next-card").click();

    await expect(
      page
        .getByTestId("card-modal")
        .getByTestId("card-face")
        .getByTestId("card-name-inner"),
    ).toContainText("Eye of the Djinn");
  });
});
