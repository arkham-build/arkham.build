import { expect, test } from "@playwright/test";
import { mockApiCalls } from "./mocks";

test.beforeEach(async ({ page }) => {
  await mockApiCalls(page);
});

test("search opens browse mode and returning home clears the query", async ({
  page,
}) => {
  await page.goto("/");
  const search = page.getByTestId("search-input");
  await search.fill("Roland Banks");
  await expect(page).toHaveURL("/?view=browse");
  await expect(page.getByTestId("listcard-01001")).toBeVisible();

  await page.getByRole("button", { name: "Back to home" }).click();
  await expect(page).toHaveURL("/");
  await expect(search).toHaveValue("");
  await expect(page.getByTestId("listcard-01001")).not.toBeVisible();
});

test("a faction shortcut filters cards until the user returns home", async ({
  page,
}) => {
  await page.goto("/");
  const seeker = page.getByTestId("filters-faction-seeker");
  await seeker.click();
  await expect(page).toHaveURL("/?view=browse");
  await expect(seeker).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("Escape");
  await expect(page.getByText(/again to go back to home/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Browse all cards" }).click();
  await expect(page.getByTestId("card-list-config")).toBeVisible();
  await expect(seeker).toHaveAttribute("aria-pressed", "false");
});

test("resources stay available when there are no fan-made projects", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: /Rules reference/ }),
  ).toHaveAttribute("href", "/rules");
  await expect(
    page.getByRole("link", { name: /BuildQL reference/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "New fan-made content" }),
  ).toHaveCount(0);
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
