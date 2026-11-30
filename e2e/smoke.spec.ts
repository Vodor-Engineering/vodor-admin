import { expect, test } from "@playwright/test";

test("home renders without errors", async ({ page }) => {
  // Page errors and console errors (hydration mismatches show up here) fail the test.
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await expect(page).toHaveTitle("Vodor Admin");
  await expect(page.getByRole("heading", { name: "Vodor Admin" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
});
