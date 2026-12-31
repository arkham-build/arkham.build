import { expect, test } from "@playwright/test";
import { mockApiCalls } from "./mocks";

test.beforeEach(async ({ page }) => {
  await mockApiCalls(page);
});

test("classic users can open the hub without leaving classic view", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Switch home to classic view" })
    .click();
  const switchToHub = page.getByRole("button", { name: "Back to home" });
  await expect(switchToHub).toBeVisible();
  await switchToHub.click();
  await expect(page).toHaveURL("/?view=home");
  await expect(page.getByTestId("toggle-card-type")).toBeVisible();
  await page.goto("/");
  await expect(switchToHub).toBeVisible();
});

test("classic users can make the hub their start page", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Switch home to classic view" })
    .click();
  await page.getByRole("button", { name: "Back to home" }).click();
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Make this my start page" })
    .click();
  await expect(page).toHaveURL("/");
  const browse = page.getByTestId("toggle-card-type");
  await expect(browse).toBeVisible();
  await page.reload();
  await expect(browse).toBeVisible();
});

test("search opens browse mode and returning home clears the query", async ({
  page,
}) => {
  await page.goto("/");
  const search = page.getByTestId("search-input");
  await search.fill("Roland Banks");
  await expect(page).toHaveURL("/?view=browse");
  await expect(page.getByTestId("listcard-01001")).toBeVisible();
  await expect(
    page.getByTestId("toggle-card-type").locator('[aria-pressed="true"]'),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Back to home" }).click();
  await expect(page).toHaveURL("/");
  await expect(search).toHaveValue("");
  await expect(page.getByTestId("listcard-01001")).not.toBeVisible();
});

test("home shows the four newest fan-made projects in date order", async ({
  page,
}) => {
  const data = [2, 5, 1, 4, 3].map((day) => ({
    id: String(day),
    bucket_path: `fan_made_content/${day}/project.json`,
    created_at: `2026-01-0${day}T00:00:00.000Z`,
    meta: {
      code: `project-${day}`,
      name: `Project ${day}`,
      author: "Test",
      language: "en",
    },
  }));
  await page.route("**/v2/public/fan-made-project-info", (route) =>
    route.fulfill({ json: { data } }),
  );
  await page.goto("/");

  const section = page.getByRole("region", { name: "New fan-made content" });
  const projects = section.getByRole("link", { name: /Project/ });
  await expect(projects).toContainText([
    "Project 5",
    "Project 4",
    "Project 3",
    "Project 2",
  ]);
  await expect(projects).toHaveCount(4);
  await expect(projects.first()).toHaveAttribute(
    "href",
    "/fan-made-content/preview/project-5",
  );
  await expect(section.getByRole("link", { name: "See all" })).toHaveAttribute(
    "href",
    "/settings?tab=fan-made-content",
  );
});
