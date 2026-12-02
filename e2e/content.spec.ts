import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";

// Banners and pages, checked against what the shop's public API then serves.
// Names start "E2E" so other specs' data never matches.
const owner = { email: "staff-owner@e2e.test", password: "e2e-password-123" };

let api: APIRequestContext;
let errors: string[];

const data = async (res: APIResponse) => {
  expect(res.ok(), await res.text()).toBe(true);
  return (await res.json()).data;
};
const shopBanners = async (): Promise<string[]> =>
  (await data(await api.get("/v1/site"))).banners.map((b: { title: string }) => b.title);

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

test("staff add a home page banner, hide it, then delete it", async ({ page }) => {
  await page.goto("/banners");
  await page.getByRole("button", { name: "Add banner" }).click();
  const form = page.getByRole("dialog", { name: "Add banner" });
  await form.getByLabel("Title").fill("E2E Summer Linen");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toHaveText("Image is required.");

  await form.getByLabel("Choose image").setInputFiles("e2e/fixtures/wide-photo.jpg");
  await expect(form.getByRole("img", { name: "Image 1" })).toHaveAttribute("src", /\/media\/banners\/[0-9a-f-]{36}\.webp$/);
  await form.getByLabel("Link").fill("javascript:alert(1)"); // would run on the shop
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toContainText("Link must be a page on this site");
  await form.getByLabel("Link").fill("/the-signature-collection");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();

  const row = page.getByRole("row", { name: /E2E Summer Linen/ });
  await expect(row).toContainText("/the-signature-collection");
  await expect(row).toContainText("On shop");
  expect(await shopBanners()).toContain("E2E Summer Linen");

  await row.getByRole("button", { name: "Edit E2E Summer Linen" }).click();
  const edit = page.getByRole("dialog", { name: "Edit E2E Summer Linen" });
  await edit.getByLabel("On the shop").uncheck();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await expect(row).toContainText("Hidden");
  expect(await shopBanners()).not.toContain("E2E Summer Linen");
  await page.getByRole("button", { name: /^On shop \d+$/ }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: /^Hidden \d+$/ }).click();
  await expect(row).toBeVisible();

  await row.getByRole("button", { name: "Edit E2E Summer Linen" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete E2E Summer Linen?" });
  await edit.getByRole("button", { name: "Delete" }).click();
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused(); // Enter never deletes
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(confirm).toBeHidden();
  await expect(edit).toBeVisible(); // backing out keeps the banner and its dialog
  await edit.getByRole("button", { name: "Delete" }).click();
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(row).toHaveCount(0);
});

test("staff write a page in sections, edit it, then delete it", async ({ page }) => {
  await page.goto("/pages");
  await page.getByRole("button", { name: "Add page" }).click();
  const form = page.getByRole("dialog", { name: "Add page" });
  await form.getByLabel("Page title").fill("E2E Policy");
  await expect(form.getByLabel("Slug")).toHaveValue("e2e-policy");

  await form.getByRole("button", { name: "Add section" }).click();
  await form.getByRole("button", { name: "Add section" }).click();
  const first = form.getByRole("group", { name: "Section 1" });
  await first.getByLabel("Title").fill("Returns");
  await first.getByRole("textbox", { name: "Text" }).click();
  await page.keyboard.type("Within ");
  await first.getByRole("button", { name: "Bold" }).click();
  await expect(first.getByRole("textbox", { name: "Text" })).toBeFocused(); // TipTap gives focus back a frame after the click
  await page.keyboard.type("14 days");
  const second = form.getByRole("group", { name: "Section 2" });
  await second.getByLabel("Title").fill("Exchanges");
  await second.getByRole("textbox", { name: "Text" }).click();
  await page.keyboard.type("Any size.");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();

  const row = page.getByRole("row", { name: /E2E Policy/ });
  await expect(row).toContainText("e2e-policy");
  await page.getByLabel("Search pages").fill("E2E-POLICY");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=E2E-POLICY/); // else the next fill races the box's reset
  await expect(row).toBeVisible();
  await page.getByLabel("Search pages").fill("no such page");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("No pages match.")).toBeVisible();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(row.getByRole("cell").nth(2)).toHaveText("2");
  expect((await data(await api.get("/v1/pages/e2e-policy"))).page.sections).toEqual([
    { title: "Returns", body: "<p>Within <strong>14 days</strong></p>" },
    { title: "Exchanges", body: "<p>Any size.</p>" },
  ]);

  // Removing the first section keeps the second's text.
  await row.getByRole("button", { name: "Edit E2E Policy" }).click();
  const edit = page.getByRole("dialog", { name: "Edit E2E Policy" });
  await edit.getByRole("button", { name: "Remove section 1" }).click();
  await expect(edit.getByRole("group", { name: "Section 1" }).getByLabel("Title")).toHaveValue("Exchanges");
  await expect(edit.getByRole("textbox", { name: "Text" })).toHaveText("Any size.");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  expect((await data(await api.get("/v1/pages/e2e-policy"))).page.sections).toEqual([
    { title: "Exchanges", body: "<p>Any size.</p>" },
  ]);

  await row.getByRole("button", { name: "Edit E2E Policy" }).click();
  await edit.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: /^Delete / }).getByRole("button", { name: "Delete" }).click();
  await expect(row).toHaveCount(0);
  expect((await api.get("/v1/pages/e2e-policy")).status()).toBe(404);
});
