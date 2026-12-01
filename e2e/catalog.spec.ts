import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";

// Builds a category and a product in the admin, works its stock, then deletes
// both. Names start "E2E Catalog" / "E2E Tees" so other specs' data never matches.
const owner = { email: "staff-owner@e2e.test", password: "e2e-password-123" };

test.describe.configure({ mode: "serial" });

let api: APIRequestContext;
let errors: string[];

const data = async (res: APIResponse) => {
  expect(res.ok(), await res.text()).toBe(true);
  return (await res.json()).data;
};

type Variant = { id: string; attrs: { Size: string }; stock: number };
const variants = async (): Promise<Variant[]> =>
  (await data(await api.get("/v1/admin/products?q=E2E Catalog"))).products[0].variants;
const stockOf = (vs: Variant[], size: string) => vs.find((v) => v.attrs.Size === size)?.stock;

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

test("staff add a category and a product with options and stock", async ({ page }) => {
  await page.goto("/categories");
  await page.getByRole("button", { name: "Add category" }).click();
  const cat = page.getByRole("dialog", { name: "Add category" });
  await cat.getByLabel("Name").fill("E2E Tees");
  await expect(cat.getByLabel("Slug")).toHaveValue("e2e-tees"); // follows the name
  await cat.getByRole("button", { name: "Save" }).click();
  await expect(cat).toBeHidden();
  await expect(page.getByRole("row", { name: /E2E Tees/ })).toContainText("e2e-tees");

  await page.goto("/products");
  await page.getByRole("button", { name: "Add product" }).click();
  const form = page.getByRole("dialog", { name: "Add product" });
  await form.getByLabel("Title").fill("E2E Catalog Tee");
  await expect(form.getByLabel("Slug")).toHaveValue("e2e-catalog-tee");
  await form.getByLabel("Category").selectOption("E2E Tees");
  await form.getByLabel("Price (taka)").fill("1200");

  const description = form.getByRole("textbox", { name: "Description" });
  await description.click();
  await page.keyboard.type("Soft ");
  const bold = form.getByRole("button", { name: "Bold" });
  await bold.click();
  await expect(bold).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.type("cotton");

  await form.getByLabel("On the shop").check();
  await form.getByRole("button", { name: "Add option" }).click();
  await form.getByLabel("Option 1 Name").fill("Size");
  await form.getByLabel("Option 1 Values, comma-separated").fill("S, M");
  await expect(form.getByLabel(/^Stock of/)).toHaveCount(2); // a variant per value
  await form.getByLabel("Stock of Size: S", { exact: true }).fill("4");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();

  const row = page.getByRole("row", { name: /E2E Catalog Tee/ });
  await expect(row).toContainText("E2E Tees");
  await expect(row).toContainText("৳1,200");
  await expect(row).toContainText("4 pcs");
  await expect(row).toContainText("On shop");

  // What the shop now serves.
  const { product } = await data(await api.get("/v1/products/e2e-catalog-tee"));
  expect(product.description).toBe("<p>Soft <strong>cotton</strong></p>");
  expect(stockOf(product.variants, "S")).toBe(4);
  expect(stockOf(product.variants, "M")).toBe(0);
});

test("inventory lists what's out of stock and saves a new count", async ({ page }) => {
  await page.goto("/inventory?level=out&q=E2E Catalog");
  await expect(page.getByRole("button", { name: "Out of stock" })).toHaveAttribute("aria-pressed", "true");
  const count = page.getByLabel("Stock of E2E Catalog Tee (Size: M)");
  await expect(count).toHaveValue("0");
  await expect(page.getByLabel("Stock of E2E Catalog Tee (Size: S)")).toHaveCount(0);

  await count.fill("7");
  await page.getByRole("button", { name: "Save stock of E2E Catalog Tee (Size: M)" }).click();
  await expect(page.getByText("Nothing matches.")).toBeVisible(); // no longer out

  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(count).toHaveValue("7");
  expect(stockOf(await variants(), "M")).toBe(7);
});

test("editing keeps counts it didn't touch, then the category and product are deleted", async ({ page }) => {
  await page.goto("/products?q=E2E Catalog");
  await page.getByRole("button", { name: "Edit E2E Catalog Tee" }).click();
  const form = page.getByRole("dialog", { name: "Edit E2E Catalog Tee" });
  await expect(form.getByRole("textbox", { name: "Description" })).toContainText("Soft cotton");
  await form.getByLabel("Option 1 Values, comma-separated").fill("S, M, L");
  await expect(form.getByRole("listitem").filter({ hasText: "Size: L" })).toContainText("new");

  // A sale while the form is open: S goes 4 → 3. Saving mustn't put it back.
  const s = (await variants()).find((v) => v.attrs.Size === "S")!;
  await data(await api.put(`/v1/admin/inventory/${s.id}`, { data: { stock: 3 } }));
  await form.getByLabel("Stock of Size: L", { exact: true }).fill("2");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();
  const after = await variants();
  expect(after.find((v) => v.attrs.Size === "S")?.id).toBe(s.id); // same variant, kept
  expect([stockOf(after, "S"), stockOf(after, "M"), stockOf(after, "L")]).toEqual([3, 7, 2]);

  await page.goto("/categories");
  await page.getByRole("button", { name: "Edit E2E Tees" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("dialog", { name: "Edit E2E Tees" }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("row", { name: /E2E Tees/ })).toHaveCount(0);

  await page.goto("/products?q=E2E Catalog");
  const row = page.getByRole("row", { name: /E2E Catalog Tee/ });
  await expect(row.getByRole("cell").nth(1)).toHaveText("None"); // uncategorised
  await row.getByRole("button", { name: "Edit E2E Catalog Tee" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("dialog", { name: "Edit E2E Catalog Tee" }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No products match.")).toBeVisible();
});
