import { readFile } from "node:fs/promises";
import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";

// The sales report against the API's own numbers, and changing your password.
const owner = { email: "staff-owner@e2e.test", password: "e2e-password-123" };

let api: APIRequestContext;
let errors: string[];

const data = async (res: APIResponse) => {
  expect(res.ok(), await res.text()).toBe(true);
  return (await res.json()).data;
};

const dhakaDay = (n: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(Date.now() + n * 86_400_000);
const salesResponse = (r: { url(): string }) => r.url().includes("/v1/admin/reports/sales");

test.beforeAll(async ({ playwright }) => {
  api = await playwright.request.newContext({
    baseURL: "http://localhost:8080",
    extraHTTPHeaders: { Origin: "http://localhost:3001" },
  });
  await data(await api.post("/v1/admin/auth/login", { data: owner }));
});

test.afterAll(() => api.dispose());

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
});

test.afterEach(() => expect(errors).toEqual([]));

test("the sales report shows the API's totals by day and switches ranges", async ({ page }) => {
  await page.context().addCookies((await api.storageState()).cookies);
  // Checked against the page's own response: orders.spec places orders in
  // parallel, so a second fetch, or an order of this spec's, would change counts.
  const first = page.waitForResponse(salesResponse);
  await page.goto("/reports");
  const report = (await (await first).json()).data;
  expect([report.from, report.to, report.days.length]).toEqual([dhakaDay(-29), dhakaDay(0), 30]);
  await expect(page.getByRole("button", { name: "Last 30 days" })).toHaveAttribute("aria-pressed", "true");
  const tiles = page.getByRole("listitem");
  await expect(tiles.nth(0)).toHaveText(new RegExp(`^Orders${report.total.orders}placed`));
  await expect(tiles.nth(1)).toContainText(`Sales৳${report.total.sales.toLocaleString("en-US")}`);
  await expect(tiles.nth(2)).toContainText(`Revenue৳${report.total.revenue.toLocaleString("en-US")}`);

  const today = report.days.at(-1);
  const rows = page.getByRole("row");
  await expect(rows).toHaveCount(31); // header + a row per day, newest first
  await expect(rows.nth(1).getByRole("cell").nth(1)).toHaveText(`${today.orders}`);
  await expect(rows.nth(1).getByRole("cell").nth(2)).toHaveText(`৳${today.sales.toLocaleString("en-US")}`);

  // The chart is a canvas with a text name; the day table is its table view.
  await expect(page.getByRole("img", { name: /^Sales by day, .+ in all\./ })).toBeVisible();

  // The CSV has the same days, oldest first, as plain numbers.
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`vodor-sales-${report.from}-to-${report.to}.csv`);
  const lines = (await readFile(await file.path(), "utf8")).split("\r\n");
  expect(lines).toEqual([
    "Date,Orders,Sales (taka),Revenue (taka)",
    ...report.days.map((d: { date: string; orders: number; sales: number; revenue: number }) =>
      [d.date, d.orders, d.sales, d.revenue].join(","),
    ),
    "",
  ]);

  const week = page.waitForResponse(salesResponse);
  await page.getByRole("button", { name: "Last 7 days" }).click();
  expect((await (await week).json()).data.days).toHaveLength(7);
  await expect(page).toHaveURL(new RegExp(`from=${dhakaDay(-6)}&to=${dhakaDay(0)}`));
  await expect(rows).toHaveCount(8);
  await expect(page.getByLabel("From")).toHaveValue(dhakaDay(-6));
  await expect(page.getByRole("button", { name: "Last 7 days" })).toHaveAttribute("aria-pressed", "true");

  // A range typed in applies on Show.
  const custom = page.waitForResponse(salesResponse);
  await page.getByLabel("From").fill(dhakaDay(-9));
  await page.getByRole("button", { name: "Show" }).click();
  expect((await (await custom).json()).data.days).toHaveLength(10);
  await expect(rows).toHaveCount(11);
  await expect(page.getByRole("button", { name: "Last 7 days" })).toHaveAttribute("aria-pressed", "false");

  // A start after the end is the API's to refuse, and it says so at once.
  await page.getByLabel("From").fill(dhakaDay(1));
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Choose a range of 1 to 366 days, from before to.",
  );
});

test("staff change their own password, which signs out their other sessions", async ({ page, playwright }) => {
  const member = { email: "password@e2e.test", password: "old-password-123" };
  await data(
    await api.post("/v1/admin/staff", {
      data: { name: "E2E Password", ...member, role: "staff", sections: ["dashboard"], active: true },
    }),
  );
  // Another device of theirs, logged in before the change.
  const other = await playwright.request.newContext({
    baseURL: "http://localhost:8080",
    extraHTTPHeaders: { Origin: "http://localhost:3001" },
  });
  await data(await other.post("/v1/admin/auth/login", { data: member }));
  await page.context().addCookies((await other.storageState()).cookies);

  await page.goto("/");
  await page.getByRole("link", { name: "Account" }).click();
  await expect(page.getByRole("link", { name: "Account" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Signed in as E2E Password, password@e2e.test.")).toBeVisible();
  const form = page.locator("form");

  await page.getByLabel("Current password").fill("wrong-password-1");
  await page.getByLabel("New password", { exact: true }).fill("new-password-456");
  await page.getByLabel("Repeat new password").fill("new-password-456");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(form.getByRole("alert")).toHaveText("Current password is wrong.");

  await page.getByLabel("Current password").fill(member.password);
  await page.getByLabel("Repeat new password").fill("new-password-789");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(form.getByRole("alert")).toHaveText("The new passwords don't match.");

  await page.getByLabel("Repeat new password").fill("new-password-456");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(form.getByRole("status")).toHaveText(
    "Password changed. Every other device is signed out; this one stays signed in.",
  );
  await expect(form.getByRole("alert")).toHaveCount(0);
  await expect(page.getByLabel("Current password")).toHaveValue("");

  expect((await other.get("/v1/admin/auth/me")).status()).toBe(401);
  await page.reload();
  await expect(page.getByText("Signed in as E2E Password, password@e2e.test.")).toBeVisible();
  await other.dispose();
});
