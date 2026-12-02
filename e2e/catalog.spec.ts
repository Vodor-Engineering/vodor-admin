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
// Where e2e/fake-storage.mjs serves uploads, like the media bucket's public URLs.
const mediaURL = (folder: string) =>
  new RegExp(`^http://127\\.0\\.0\\.1:8091/storage/v1/object/public/media/${folder}/[0-9a-f-]{36}\\.webp$`);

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
  await cat.getByLabel("Choose image").setInputFiles("e2e/fixtures/square.png");
  await expect(cat.getByRole("img", { name: "Image 1" })).toHaveAttribute("src", mediaURL("categories"));
  await expect(cat.getByLabel("Choose image")).toHaveCount(0); // one image only
  await cat.getByRole("button", { name: "Save" }).click();
  await expect(cat).toBeHidden();
  await expect(page.getByRole("row", { name: /E2E Tees/ })).toContainText("e2e-tees");
  await page.getByLabel("Search categories").fill("E2E-TEES"); // name or slug, any case
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=E2E-TEES/); // else the next fill races the box's reset
  await expect(page.getByRole("main").getByRole("row")).toHaveCount(2); // with the header row
  await page.getByLabel("Search categories").fill("no such category");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("No categories match.")).toBeVisible();

  await page.goto("/products");
  await page.getByRole("button", { name: "Add product" }).click();
  const form = page.getByRole("dialog", { name: "Add product" });
  await form.getByLabel("Title").fill("E2E Catalog Tee");
  await expect(form.getByLabel("Slug")).toHaveValue("e2e-catalog-tee");
  await form.getByLabel("Category").selectOption("E2E Tees");
  await form.getByLabel("Price (taka)").fill("1200");

  // A JPEG goes in; a WebP no wider than 1600px is stored.
  const addPhotos = form.getByLabel("Add photos");
  await addPhotos.setInputFiles("e2e/fixtures/wide-photo.jpg");
  const photo = form.getByRole("img", { name: "Photo 1" });
  await expect(photo).toHaveAttribute("src", mediaURL("products"));
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]))
    .toEqual([1600, 800]);
  const photoURL = await photo.getAttribute("src");
  await addPhotos.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a photo") });
  await expect(form.getByRole("alert")).toHaveText("Can't read notes.txt. Choose a photo, like a JPG or PNG.");
  await expect(form.getByRole("img")).toHaveCount(1);

  const description = form.getByRole("textbox", { name: "Description" });
  await description.click();
  await page.keyboard.type("Soft ");
  const bold = form.getByRole("button", { name: "Bold" });
  await bold.click();
  await expect(bold).toHaveAttribute("aria-pressed", "true");
  await expect(description).toBeFocused(); // TipTap gives focus back a frame after the click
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
  await expect(row.locator("img")).toHaveAttribute("src", photoURL!); // the cover

  // Filters: other specs' products are in other categories.
  await page.getByLabel("Category").selectOption("E2E Tees");
  await expect(page).toHaveURL(/category=[0-9a-f-]{36}/);
  await expect(page.getByRole("main").getByRole("row")).toHaveCount(2); // with the header
  await page.getByRole("button", { name: "Draft" }).click();
  await expect(page.getByText("No products match.")).toBeVisible();
  await page.getByRole("button", { name: "On shop" }).click();
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: "Out of stock" }).click();
  await expect(page.getByText("No products match.")).toBeVisible(); // S has 4
  await page.getByRole("button", { name: "Out of stock" }).click();
  await expect(row).toBeVisible();

  // What the shop now serves.
  const { product } = await data(await api.get("/v1/products/e2e-catalog-tee"));
  expect(product.description).toBe("<p>Soft <strong>cotton</strong></p>");
  expect(stockOf(product.variants, "S")).toBe(4);
  expect(stockOf(product.variants, "M")).toBe(0);
  expect(product.images).toEqual([photoURL]);
  const stored = await api.get(product.images[0]);
  expect(stored.headers()["content-type"]).toBe("image/webp");
  expect((await stored.body()).subarray(8, 12).toString()).toBe("WEBP");
  const { categories } = await data(await api.get("/v1/categories"));
  expect(categories.find((c: { slug: string }) => c.slug === "e2e-tees").image).toMatch(mediaURL("categories"));

  // Duplicate: a draft with the same details and photos, but no stock.
  await page.goto("/products?q=E2E Catalog");
  await row.getByRole("button", { name: "Edit E2E Catalog Tee" }).click();
  await page.getByRole("dialog", { name: "Edit E2E Catalog Tee" }).getByRole("button", { name: "Duplicate" }).click();
  const copy = page.getByRole("dialog", { name: "Add product" });
  await expect(copy.getByLabel("Title")).toHaveValue("E2E Catalog Tee (copy)");
  await expect(copy.getByLabel("Slug")).toHaveValue("e2e-catalog-tee-copy");
  await expect(copy.getByLabel("Category")).toHaveValue(/^[0-9a-f-]{36}$/);
  await expect(copy.getByLabel("Price (taka)")).toHaveValue("1200");
  await expect(copy.getByLabel("Stock of Size: S", { exact: true })).toHaveValue("0");
  await expect(copy.getByLabel("On the shop")).not.toBeChecked();
  await copy.getByLabel("Title").fill("E2E Copy Navy"); // not "E2E Catalog", which later tests look up
  await expect(copy.getByLabel("Slug")).toHaveValue("e2e-copy-navy");
  // A second photo, moved in front, becomes the cover.
  await copy.getByLabel("Add photos").setInputFiles("e2e/fixtures/square.png");
  const second = await copy.getByRole("img", { name: "Photo 2" }).getAttribute("src");
  await copy.getByRole("button", { name: "Move photo 2 left" }).click();
  await expect(copy.getByRole("img", { name: "Photo 1" })).toHaveAttribute("src", second!);
  await expect(copy.getByRole("button", { name: "Move photo 1 left" })).toHaveCount(0);
  await copy.getByRole("button", { name: "Save" }).click();
  await expect(copy).toBeHidden();
  const [made] = (await data(await api.get("/v1/admin/products?q=E2E Copy"))).products;
  expect([made.images, made.active, made.variants.map((v: Variant) => v.stock)]).toEqual([[second, photoURL], false, [0, 0]]);
  expect((await api.delete(`/v1/admin/products/${made.id}`)).ok()).toBe(true);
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

  await page.getByLabel("Category").selectOption("E2E Tees");
  await expect(page).toHaveURL(/category=[0-9a-f-]{36}/);
  await expect(count).toHaveValue("7");
  await page.getByLabel("Category").selectOption("No category");
  await expect(page.getByText("Nothing matches.")).toBeVisible();
});

test("editing keeps counts it didn't touch, then the category and product are deleted", async ({ page }) => {
  await page.goto("/products?q=E2E Catalog");
  await page.getByRole("button", { name: "Edit E2E Catalog Tee" }).click();
  const form = page.getByRole("dialog", { name: "Edit E2E Catalog Tee" });
  await expect(form.getByRole("textbox", { name: "Description" })).toContainText("Soft cotton");
  await expect(form.getByRole("img", { name: "Photo 1" })).toHaveAttribute("src", mediaURL("products"));
  await form.getByRole("button", { name: "Remove photo 1" }).click();
  await expect(form.getByRole("img")).toHaveCount(0);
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
  expect((await data(await api.get("/v1/admin/products?q=E2E Catalog"))).products[0].images).toEqual([]);

  await page.goto("/categories");
  await page.getByRole("button", { name: "Edit E2E Tees" }).click();
  await page.getByRole("dialog", { name: "Edit E2E Tees" }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: /^Delete / }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("row", { name: /E2E Tees/ })).toHaveCount(0);

  await page.goto("/products?q=E2E Catalog");
  const row = page.getByRole("row", { name: /E2E Catalog Tee/ });
  await expect(row.getByRole("cell").nth(1)).toHaveText("None"); // uncategorised
  await row.getByRole("button", { name: "Edit E2E Catalog Tee" }).click();
  await page.getByRole("dialog", { name: "Edit E2E Catalog Tee" }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: /^Delete / }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No products match.")).toBeVisible();
});
