import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";

// Coupons and store settings, checked against what the API saved.
const owner = { email: "staff-owner@e2e.test", password: "e2e-password-123" };
// orders.spec puts this in place too and needs it to place orders. Specs run in
// parallel, so the settings test never saves anything without it.
const baseline = { store_name: "Vodor", checkout_open: true, shipping_zones: [{ name: "Inside Dhaka", fee: 60 }] };

let api: APIRequestContext;
let errors: string[];

const data = async (res: APIResponse) => {
  expect(res.ok(), await res.text()).toBe(true);
  return (await res.json()).data;
};

// A Dhaka calendar day, n days from today, as a date input wants it (YYYY-MM-DD).
const dhakaDay = (n: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(Date.now() + n * 86_400_000);
const dayStart = (day: string, plusDays = 0) => Date.parse(`${day}T00:00:00+06:00`) + plusDays * 86_400_000;

test.beforeAll(async ({ playwright }) => {
  api = await playwright.request.newContext({
    baseURL: "http://localhost:8080",
    extraHTTPHeaders: { Origin: "http://localhost:3001" },
  });
  await data(await api.post("/v1/admin/auth/login", { data: owner }));
});

test.afterAll(() => api.dispose());

test.beforeEach(async ({ page }) => {
  // Reuse the API login: login is rate limited per IP.
  await page.context().addCookies((await api.storageState()).cookies);
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
});

test.afterEach(() => expect(errors).toEqual([]));

test("staff add a dated coupon, change it, turn it off, then delete it", async ({ page }) => {
  const coupon = async () =>
    (await data(await api.get("/v1/admin/coupons"))).coupons.find((c: { code: string }) => c.code === "E2E-EID10");

  await page.goto("/coupons");
  await page.getByRole("button", { name: "Add coupon" }).click();
  const form = page.getByRole("dialog", { name: "Add coupon" });
  await form.getByLabel("Code").fill("e2e-eid10"); // saved upper-case
  await form.getByLabel("Percent off", { exact: true }).fill("10");
  await form.getByLabel("First day").fill(dhakaDay(0));
  await form.getByLabel("Last day").fill(dhakaDay(-1));
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toHaveText("The end date must be after the start date.");

  await form.getByLabel("Last day").fill(dhakaDay(30));
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();
  const row = page.getByRole("row", { name: /E2E-EID10/ });
  await expect(row).toContainText("10% off");
  await expect(row).toContainText("0 (no limit)"); // uses so far
  await expect(row).toContainText("Active");
  // Runs from the start of the first day to the end of the last, Dhaka time.
  let saved = await coupon();
  expect([saved.kind, saved.value, saved.max_uses, saved.active]).toEqual(["percent", 10, null, true]);
  expect(Date.parse(saved.starts_at)).toBe(dayStart(dhakaDay(0)));
  expect(Date.parse(saved.ends_at)).toBe(dayStart(dhakaDay(30), 1));

  // The form shows the same days back.
  await row.getByRole("button", { name: "Edit E2E-EID10" }).click();
  const edit = page.getByRole("dialog", { name: "Edit E2E-EID10" });
  await expect(edit.getByLabel("First day")).toHaveValue(dhakaDay(0));
  await expect(edit.getByLabel("Last day")).toHaveValue(dhakaDay(30));
  await edit.getByRole("radio", { name: "Taka", exact: true }).check();
  await edit.getByLabel("Taka off", { exact: true }).fill("200");
  await edit.getByLabel("First day").fill(dhakaDay(1));
  await edit.getByLabel("Last day").fill("");
  await edit.getByLabel("Max uses").fill("50");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await expect(row).toContainText("৳200 off");
  await expect(row).toContainText("0 of 50");
  await expect(row).toContainText("Scheduled");
  // Filtered here, from the whole list: by status, and by code in any case.
  await page.getByRole("button", { name: /^Active \d+$/ }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: /^Scheduled \d+$/ }).click();
  await expect(row).toBeVisible();
  await page.getByLabel("Search coupons").fill("eid10");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=eid10/); // else the next fill races the box's reset
  await expect(page.getByRole("button", { name: /^Scheduled/ })).toHaveText("Scheduled 1");
  await expect(row).toBeVisible();
  await page.getByLabel("Search coupons").fill("no-such-code");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("No coupons match.")).toBeVisible();
  await page.goto("/coupons");
  saved = await coupon();
  expect([saved.kind, saved.value, saved.max_uses, saved.ends_at]).toEqual(["fixed", 200, 50, null]);
  expect(Date.parse(saved.starts_at)).toBe(dayStart(dhakaDay(1)));

  await row.getByRole("button", { name: "Edit E2E-EID10" }).click();
  await edit.getByLabel("On (buyers can use it)").uncheck();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await expect(row).toContainText("Off");
  expect((await coupon()).active).toBe(false);

  await row.getByRole("button", { name: "Edit E2E-EID10" }).click();
  await edit.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: /^Delete / }).getByRole("button", { name: "Delete" }).click();
  await expect(row).toHaveCount(0);
  expect(await coupon()).toBeUndefined();
});

test("staff edit the store's details and shipping zones", async ({ page }) => {
  await data(await api.put("/v1/admin/settings", { data: baseline }));
  await page.goto("/settings");
  const form = page.locator("form"); // Next has its own role="alert" route announcer
  await expect(page.getByLabel("Store name")).toHaveValue("Vodor");
  const first = page.getByRole("group", { name: "Zone 1" });
  await expect(first.getByLabel("Zone name")).toHaveValue("Inside Dhaka");
  await expect(first.getByLabel("Fee (taka)")).toHaveValue("60");
  await expect(page.getByLabel("Checkout is open")).toBeChecked();

  await page.getByLabel("Phone").fill("01711000000");
  await page.getByLabel("Email").fill("hello@vodor.test");
  await page.getByLabel("Address").fill("House 1, Road 2, Dhaka");
  await page.getByRole("button", { name: "Add zone" }).click();
  const second = page.getByRole("group", { name: "Zone 2" });
  await second.getByLabel("Zone name").fill("inside dhaka");
  await second.getByLabel("Fee (taka)").fill("100");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toHaveText('Zone "inside dhaka" is listed twice.');

  await second.getByLabel("Zone name").fill("E2E Outside Dhaka");
  const put = page.waitForResponse((r) => r.url().endsWith("/v1/admin/settings") && r.request().method() === "PUT");
  await page.getByRole("button", { name: "Save" }).click();
  // The saved row comes back in the response: a GET could race orders.spec resetting it.
  expect((await (await put).json()).data.settings).toMatchObject({
    store_name: "Vodor",
    phone: "01711000000",
    email: "hello@vodor.test",
    address: "House 1, Road 2, Dhaka",
    checkout_open: true,
    shipping_zones: [
      { name: "Inside Dhaka", fee: 60 },
      { name: "E2E Outside Dhaka", fee: 100 },
    ],
  });
  await expect(form.getByRole("status")).toHaveText("Saved.");
  await page.getByLabel("Phone").fill("01711000001");
  await expect(form.getByRole("status")).toHaveText("");

  // Checkout can't stay open with no zone to pick; nothing is saved.
  await page.getByRole("button", { name: "Remove zone 2" }).click();
  await page.getByRole("button", { name: "Remove zone 1" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toHaveText("Add a shipping zone before opening checkout.");

  await data(await api.put("/v1/admin/settings", { data: baseline }));
});
