import { expect, test } from "@playwright/test";

// Seeded on a fresh local database by e2e/start-api.sh.
const owner = { name: "E2E Owner", email: "owner@e2e.test", password: "e2e-password-123" };
const ME = "http://localhost:8080/v1/admin/auth/me";

// Serial: logout revokes every session of the one shared owner.
test.describe.configure({ mode: "serial" });

test("a logged-out visit is sent to the login page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
});

test("a wrong password shows an error and stays on login", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Password", { exact: true }).fill("wrong-password-1");
  await page.getByRole("button", { name: "Log in" }).click();
  // Scoped to <main>: Next's route announcer is also role="alert".
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Invalid email or password.");
  await expect(page).toHaveURL(/\/login$/);
});

test("the password can be shown, and remember me keeps the session for 30 days", async ({ page }) => {
  await page.goto("/login");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill(owner.password);
  const toggle = page.getByRole("button", { name: "Show password" });
  await toggle.click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(password).toHaveAttribute("type", "password");

  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Remember me").check();
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: `Welcome, ${owner.name}` })).toBeVisible();
  const [session] = (await page.context().cookies("http://localhost:8080/v1/admin")).filter(
    (c) => c.name === "vodor_admin",
  );
  expect(session.expires * 1000 - Date.now()).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);
});

test("login survives a reload, and logout revokes the session", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/login");
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Password", { exact: true }).fill(owner.password);
  await page.getByRole("button", { name: "Log in" }).click();

  const welcome = page.getByRole("heading", { name: `Welcome, ${owner.name}` });
  await expect(welcome).toBeVisible();
  await expect(page).toHaveURL("http://localhost:3001/");

  // The token is in an httpOnly cookie on the API host, out of reach of page scripts.
  const [session] = (await page.context().cookies("http://localhost:8080/v1/admin")).filter(
    (c) => c.name === "vodor_admin",
  );
  expect(session?.httpOnly).toBe(true);
  expect(session?.expires).toBe(-1); // no "remember me": gone when the browser closes
  expect(await page.evaluate(() => document.cookie)).not.toContain("vodor_admin");

  await page.reload();
  await expect(welcome).toBeVisible();
  expect(errors).toEqual([]);

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  // A copy of the old token is useless after logout, not just deleted from the browser.
  const res = await request.get(ME, { headers: { Cookie: `vodor_admin=${session.value}` } });
  expect(res.status()).toBe(401);
});

test("when the session ends, the next click goes back to login", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Password", { exact: true }).fill(owner.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: `Welcome, ${owner.name}` })).toBeVisible();

  // As if it expired or was logged out on another device.
  await page.context().clearCookies();
  await page.getByRole("link", { name: "Orders", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});
