import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";
import { days, pick, search } from "./filters";

// Seeds a product, two shop orders and a contact message through the API, then
// works them in the admin. The only spec that places orders, so counts are exact.
// Not auth.spec's owner: its logout would sign this file out.
const owner = { email: "staff-owner@e2e.test", password: "e2e-password-123" };

test.describe.configure({ mode: "serial" });

let api: APIRequestContext;
let errors: string[];
let sizeL: string; // E2E Linen Shirt's L variant

const data = async (res: APIResponse) => {
  expect(res.ok(), await res.text()).toBe(true);
  return (await res.json()).data;
};

test.beforeAll(async ({ playwright }) => {
  // localhost, not 127.0.0.1: the session cookie must be for the host the admin calls.
  api = await playwright.request.newContext({
    baseURL: "http://localhost:8080",
    extraHTTPHeaders: { Origin: "http://localhost:3001" },
  });
  await data(await api.post("/v1/admin/auth/login", { data: owner }));
  await data(
    await api.put("/v1/admin/settings", {
      data: { store_name: "Vodor", checkout_open: true, shipping_zones: [{ name: "Inside Dhaka", fee: 60 }] },
    }),
  );
  const { product } = await data(
    await api.post("/v1/admin/products", {
      data: {
        title: "E2E Linen Shirt",
        slug: "e2e-linen-shirt",
        price: 1500,
        active: true,
        images: ["http://127.0.0.1:8091/storage/v1/object/public/media/products/e2e-linen.webp"],
        options: [{ name: "Size", values: ["M", "L"] }],
        variants: [
          { attrs: { Size: "M" }, stock: 5 },
          { attrs: { Size: "L" }, stock: 3 },
        ],
      },
    }),
  );
  const variant = (size: string) =>
    product.variants.find((v: { attrs: { Size: string } }) => v.attrs.Size === size).id;
  sizeL = variant("L");
  const order = (o: object) => api.post("/v1/orders", { data: { zone: "Inside Dhaka", ...o } });
  await data(
    await order({
      name: "Rahim Uddin",
      phone: "01712345678",
      address: "House 1, Road 2, Dhanmondi",
      items: [{ variant_id: variant("M"), quantity: 2 }],
    }),
  );
  await data(
    await order({
      name: "Karim",
      phone: "01812345678",
      address: "Mirpur 10",
      note: "Call before coming",
      items: [{ variant_id: variant("L"), quantity: 1 }],
    }),
  );
  const sent = await api.post("/v1/inquiries", {
    data: { name: "Nadia", email: "nadia@example.com", message: "Do you ship to Sylhet?" },
  });
  expect(sent.ok(), await sent.text()).toBe(true); // no body
});

test.afterAll(() => api.dispose());

test.beforeEach(async ({ page }) => {
  // Reuse the API login instead of logging in again: login is rate limited per IP.
  await page.context().addCookies((await api.storageState()).cookies);
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
});

test.afterEach(() => expect(errors).toEqual([]));

test("staff work an order from the dashboard to cancelled", async ({ page }) => {
  await page.goto("/");
  const pending = page.getByRole("link", { name: /Pending/ });
  await expect(pending).toContainText("2");
  // Both orders were placed today: ৳3,060 + ৳1,560.
  for (const name of [/^Today/, /^This month/]) {
    const card = page.getByRole("link", { name });
    await expect(card).toContainText("৳4,620");
    await expect(card).toContainText("2 orders");
    await expect(card).toHaveAttribute("href", /^\/reports\?from=\d{4}-\d\d-\d\d&to=\d{4}-\d\d-\d\d$/);
  }
  await pending.click();
  await expect(page).toHaveURL(/\/orders\?status=pending$/);
  await expect(page).toHaveTitle("Orders · Vodor Admin");

  const rows = page.getByRole("main").getByRole("row"); // the header row too
  await expect(rows).toHaveCount(3);
  // Each column filters from its header; the funnel shows which are on.
  await expect(page.getByRole("button", { name: "Filter Status (on)" })).toBeVisible();
  await search(page, "Customer", "Rahim");
  await expect(page).toHaveURL(/q=Rahim/);
  await expect(rows).toHaveCount(2);

  // Filters live in the URL, so they survive a reload.
  await page.reload();
  await expect(rows).toHaveCount(2);
  await page.getByRole("button", { name: "Filter Customer (on)" }).click();
  await expect(page.getByRole("dialog", { name: "Filter Customer" }).getByRole("searchbox")).toHaveValue("Rahim");
  await page.keyboard.press("Escape");
  // Counts follow the search, whatever the status filter.
  await page.getByRole("button", { name: "Filter Status (on)" }).click();
  const statuses = page.getByRole("dialog", { name: "Filter Status" });
  await expect(statuses.getByRole("button", { name: /^Pending/ })).toHaveAttribute("aria-pressed", "true");
  await expect(statuses.getByRole("button", { name: /^Pending/ })).toContainText("1");
  await expect(statuses.getByRole("button", { name: /^All/ })).toContainText("1");
  await page.keyboard.press("Escape");
  await expect(statuses).toBeHidden();

  const tomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(Date.now() + 86_400_000);
  await days(page, "Placed", tomorrow);
  await expect(page).toHaveURL(new RegExp(`from=${tomorrow}`));
  await expect(page.getByText("No orders match.")).toBeVisible();
  await days(page, "Placed", "");
  await expect(rows).toHaveCount(2);

  // By delivery area. Through the URL: store.spec edits the areas the filter lists, in parallel.
  await page.goto("/orders?status=pending&q=Rahim&zone=Outside+Dhaka");
  await expect(page.getByText("No orders match.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await page.goto("/orders?status=pending&q=Rahim&zone=Inside+Dhaka");
  await expect(rows).toHaveCount(2);
  await pick(page, "Zone", "All areas");
  await expect(page).not.toHaveURL(/zone=/);
  await expect(rows).toHaveCount(2);
  // An order number, from the Order column.
  const number = (await rows.nth(1).getByRole("cell").first().textContent())!.slice(1);
  await search(page, "Order", number);
  await expect(page).toHaveURL(new RegExp(`q=%23${number}`));
  await expect(rows).toHaveCount(2);

  await rows.getByRole("button", { name: /View order/ }).click();
  const order = page.getByRole("dialog", { name: /Order #\d+/ });
  await expect(order).toContainText("E2E Linen Shirt");
  await expect(order).toContainText("Size: M");
  await expect(order.locator("li img")).toHaveAttribute("src", /e2e-linen\.webp$/); // the product photo
  await expect(order).toContainText("2 × ৳1,500 = ৳3,000");
  await expect(order).toContainText("৳3,060");

  await order.getByRole("button", { name: "Mark processing" }).click();
  await expect(order.locator("header").getByText("processing", { exact: true })).toBeVisible();
  await expect(page.getByText("No orders match.")).toBeVisible(); // no longer pending

  await order.getByRole("button", { name: "Cancel order" }).click();
  await page.getByRole("dialog", { name: /^Cancel order/ }).getByRole("button", { name: "Cancel order" }).click();
  await expect(order.locator("header").getByText("cancelled", { exact: true })).toBeVisible();
  await expect(order.getByRole("button", { name: /Mark/ })).toHaveCount(0); // final

  // The history names who did what; staff add notes to it.
  const history = order.getByRole("list").last();
  await expect(history.getByRole("listitem")).toHaveText([
    /^Placed on the shop/,
    /^Marked processing by E2E Staff Owner/,
    /^Marked cancelled by E2E Staff Owner/,
  ]);
  const note = order.getByLabel("Add a note for the team");
  await note.fill("Called: changed their mind");
  await order.getByRole("button", { name: "Add note" }).click();
  await expect(history.getByRole("listitem").last()).toContainText("E2E Staff Owner: Called: changed their mind");
  await expect(note).toHaveValue("");

  await order.getByRole("button", { name: "Close" }).click();
  await expect(order).toBeHidden();
  await expect(page).not.toHaveURL(/id=/);

  // Cancelling put the 2 shirts back.
  const { variants } = await data(await api.get("/v1/admin/inventory?q=E2E Linen"));
  expect(variants.find((v: { attrs: { Size: string } }) => v.attrs.Size === "M").stock).toBe(5);
});

test("staff edit a customer and open their order", async ({ page }) => {
  await page.goto("/customers");
  await search(page, "Name", "01812"); // name or phone
  const row = page.getByRole("row", { name: /01812345678/ });
  await expect(row).toContainText("৳1,560");
  await expect(page.getByRole("main").getByRole("row")).toHaveCount(2);

  // Each customer here has ordered once, and both first ordered today.
  await pick(page, "Orders", "2 or more");
  await expect(page).toHaveURL(/repeat=true/);
  await expect(page.getByText("No customers match.")).toBeVisible();
  await pick(page, "Orders", "Any");
  await expect(row).toBeVisible();
  const tomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(Date.now() + 86_400_000);
  await days(page, "Since", tomorrow);
  await expect(page).toHaveURL(new RegExp(`from=${tomorrow}`));
  await expect(page.getByText("No customers match.")).toBeVisible();
  await days(page, "Since", "");
  await expect(row).toBeVisible();

  await row.getByRole("button", { name: "View Karim" }).click();
  const customer = page.getByRole("dialog", { name: "Karim" });
  await customer.getByLabel("Name").fill("Karim Mia");
  await customer.getByRole("button", { name: "Save" }).click();
  await expect(customer.getByRole("status")).toHaveText("Saved.");
  await expect(customer.getByRole("heading", { name: "Karim Mia" })).toBeVisible();
  await expect(row).toContainText("Karim Mia");

  await customer.getByRole("link", { name: /^#\d+$/ }).click();
  await expect(page).toHaveURL(/\/orders\?id=/);
  const order = page.getByRole("dialog", { name: /Order #\d+/ });
  await expect(order).toContainText("Call before coming");
  await expect(order).toContainText("Size: L");

  // The invoice opens in its own tab, without the sidebar, and prints from its button.
  const [invoice] = await Promise.all([
    page.context().waitForEvent("page"),
    order.getByRole("link", { name: "Print invoice" }).click(),
  ]);
  await expect(invoice.getByRole("heading", { name: "Invoice" })).toBeVisible();
  await expect(invoice.getByRole("main")).toContainText(/Order #\d+/);
  await expect(invoice.getByRole("row", { name: /Size: L/ })).toContainText("৳1,500");
  await expect(invoice.getByRole("main")).toContainText("Total, cash on delivery৳1,560");
  await expect(invoice.getByRole("navigation")).toHaveCount(0);
  await invoice.evaluate(() => (window.print = () => document.body.setAttribute("data-printed", "")));
  await invoice.getByRole("button", { name: "Print" }).click();
  await expect(invoice.locator("body")).toHaveAttribute("data-printed", "");
  await invoice.close();

  // Before it ships, the buyer asks for 2 in M instead, delivered elsewhere.
  await order.getByRole("button", { name: "Edit order" }).click();
  await order.getByLabel("Address").fill("Mirpur 11");
  const line = order.getByRole("group", { name: "E2E Linen Shirt" });
  await line.getByLabel("Option").selectOption({ label: "Size: M (5 in stock)" });
  await line.getByLabel("Quantity").fill("2");
  await order.getByRole("button", { name: "Save changes" }).click();
  await expect(order.getByRole("button", { name: "Edit order" })).toBeVisible(); // back to the order
  await expect(order).toContainText("Mirpur 11");
  await expect(order).toContainText("2 × ৳1,500 = ৳3,000");
  await expect(order).toContainText("Total, cash on delivery৳3,060");
  await expect(order.getByRole("list").last().getByRole("listitem").last()).toContainText(
    "Edited the order: delivery details changed; E2E Linen Shirt (L) removed; E2E Linen Shirt (M) ×2 added; total ৳1,560 → ৳3,060.",
  );
  let { variants } = await data(await api.get("/v1/admin/inventory?q=E2E Linen"));
  const stock = (size: string) => variants.find((v: { attrs: { Size: string } }) => v.attrs.Size === size).stock;
  expect([stock("M"), stock("L")]).toEqual([3, 3]);

  // Handed to the courier, then it came back: the shirts go back in stock.
  await order.getByRole("button", { name: "Mark shipped" }).click();
  await expect(order.locator("header").getByText("shipped", { exact: true })).toBeVisible();
  await expect(order.getByRole("button", { name: "Cancel order" })).toHaveCount(0); // too late to cancel
  await order.getByRole("button", { name: "Mark returned" }).click();
  await page.getByRole("dialog", { name: /^Mark order #\d+ returned/ }).getByRole("button", { name: "Mark returned" }).click();
  await expect(order.locator("header").getByText("returned", { exact: true })).toBeVisible();
  await expect(order.getByRole("button", { name: /Mark/ })).toHaveCount(0); // final
  await expect(order.getByRole("button", { name: "Edit order" })).toHaveCount(0);
  ({ variants } = await data(await api.get("/v1/admin/inventory?q=E2E Linen")));
  expect([stock("M"), stock("L")]).toEqual([5, 3]);
});

test("staff read and delete a contact message", async ({ page }) => {
  await page.goto("/");
  const unread = page.getByRole("link", { name: /Unread messages/ });
  await expect(unread).toContainText("1");
  await unread.click();
  await expect(page).toHaveURL(/\/messages\?unread=true$/);

  const message = page.getByRole("listitem", { name: "Message from Nadia" });
  await expect(message).toContainText("Do you ship to Sylhet?");
  await message.getByRole("button", { name: "Mark read" }).click();
  await expect(page.getByText("No unread messages.")).toBeVisible();

  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(message.getByRole("button", { name: "Mark unread" })).toBeVisible();
  await message.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: /^Delete / }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No messages yet.")).toBeVisible();
});

test("on a phone, each order is a card with labelled fields", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/orders");
  const zone = page.getByRole("main").locator('td[data-label="Zone"]').first();
  await expect(zone).toHaveText(/Dhaka/);
  expect(await zone.evaluate((td) => getComputedStyle(td, "::before").content)).toBe('"Zone"');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  // The header shows as a row of the filterable columns, so their filters work here too.
  await expect(page.getByRole("main").getByRole("columnheader", { name: /Total/ })).toBeHidden();
  await pick(page, "Status", "Cancelled");
  await expect(page).toHaveURL(/status=cancelled/);
  await expect(page.getByRole("main").locator('td[data-label="Status"]').first()).toHaveText("cancelled");
});

test("a new order pops up live on any page, with a chime that can be turned off", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { notes: number };
    w.notes = 0; // the chime is two notes
    const note = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      w.notes++;
      return note.call(this);
    };
  });
  const listening = page.waitForResponse((r) => r.url().includes("/v1/admin/orders/stream"));
  await page.goto("/products");
  expect((await listening).status()).toBe(200);
  const notes = () => page.evaluate(() => (window as unknown as { notes: number }).notes);
  const sound = page.getByRole("button", { name: /New order sound/ });
  await expect(sound).toHaveAttribute("aria-pressed", "true");

  const place = async () =>
    (
      await data(
        await api.post("/v1/orders", {
          data: { name: "Tania", phone: "01612345678", address: "Banani", zone: "Inside Dhaka", items: [{ variant_id: sizeL, quantity: 1 }] },
        }),
      )
    ).order;
  const first = await place();
  const cards = page.getByRole("status");
  await expect(cards).toContainText(`New order #${first.number}`);
  await expect(cards).toContainText("Tania · ৳1,560");
  await expect.poll(notes).toBe(2);

  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  const second = await place();
  await expect(cards).toContainText(`New order #${second.number}`);
  await expect(cards.getByText(/^New order #/)).toHaveCount(2); // newest first
  expect(await notes()).toBe(2); // silent

  await cards.getByRole("link", { name: "View order" }).first().click();
  await expect(page.getByRole("dialog", { name: `Order #${second.number}` })).toBeVisible();
  await expect(cards.getByText(/^New order #/)).toHaveCount(1);
});
