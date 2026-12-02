import { expect, test, type Page } from "@playwright/test";

// Seeded by e2e/start-api.sh. Not auth.spec's owner: its logout would sign this file out.
const owner = { email: "staff-owner@e2e.test", password: "e2e-password-123" };
const clerk = { name: "E2E Clerk", email: "clerk@e2e.test", password: "clerk-password-123" };

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: /^Welcome/ })).toBeVisible();
}

test("the owner adds, disables and deletes a staff member", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await logIn(page, owner.email, owner.password);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Staff" }).click();
  await expect(page).toHaveTitle("Staff · Vodor Admin");

  await page.getByRole("button", { name: "Add staff" }).click();
  const add = page.getByRole("form", { name: "Add staff" });
  await add.getByLabel("Name").fill(clerk.name);
  await add.getByLabel("Email").fill(clerk.email);
  await add.getByLabel("Orders").check();
  await add.getByLabel("Products").check();
  await add.getByLabel("Password").fill(clerk.password);
  await add.getByRole("button", { name: "Save" }).click();
  await expect(add).toBeHidden();

  const row = page.getByRole("row", { name: new RegExp(clerk.email) });
  await expect(row).toContainText("products, orders");
  await expect(row).toContainText("Never");

  // The clerk, in their own browser, gets only their sections and no Staff page.
  const clerkContext = await browser.newContext();
  const cp = await clerkContext.newPage();
  await logIn(cp, clerk.email, clerk.password);
  await expect(cp.getByRole("main").getByRole("listitem")).toHaveText(["products", "orders"]);
  await expect(cp.getByRole("link", { name: "Staff" })).toHaveCount(0);
  await cp.goto("/staff");
  await expect(cp.getByText("Only the owner can manage staff.")).toBeVisible();

  // Disabling takes effect on the clerk's very next request.
  await row.getByRole("button", { name: "Edit" }).click();
  const edit = page.getByRole("form", { name: `Edit ${clerk.name}` });
  await edit.getByLabel("Active").uncheck();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("Disabled");
  // Filtered here, from the whole list.
  const ownerRow = page.getByRole("row", { name: new RegExp(owner.email) });
  await page.getByRole("button", { name: "Disabled" }).click();
  await expect(row).toBeVisible();
  await expect(ownerRow).toHaveCount(0);
  await page.getByRole("button", { name: "Owners" }).click();
  await expect(page.getByText("No staff match.")).toBeVisible();
  await page.getByRole("button", { name: "Any role" }).click();
  await page.getByRole("button", { name: "Any status" }).click();
  await page.getByLabel("Search staff").fill(owner.email.toUpperCase());
  await page.getByRole("button", { name: "Search" }).click();
  await expect(ownerRow).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Clear" }).click();
  await cp.reload();
  await expect(cp).toHaveURL(/\/login$/);
  await clerkContext.close();

  await row.getByRole("button", { name: "Edit" }).click();
  await edit.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: /^Delete / }).getByRole("button", { name: "Delete" }).click();
  await expect(row).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the owner can't remove their own access", async ({ page }) => {
  await logIn(page, owner.email, owner.password);
  await page.goto("/staff");
  await page.getByRole("row", { name: /staff-owner@e2e\.test/ }).getByRole("button", { name: "Edit" }).click();
  const self = page.getByRole("form", { name: "Edit E2E Staff Owner" });
  await expect(self.getByLabel("Owner")).toBeDisabled();
  await expect(self.getByLabel("Active")).toHaveCount(0);
  await expect(self.getByRole("button", { name: "Delete" })).toHaveCount(0);
});
