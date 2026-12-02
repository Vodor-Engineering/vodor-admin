import type { Page } from "@playwright/test";

// The tables' filters sit in their column headers: a funnel button opens a small panel.
const panel = async (page: Page, column: string) => {
  await page.getByRole("main").getByRole("button", { name: new RegExp(`^Filter ${column}( \\(on\\))?$`) }).click();
  return page.getByRole("dialog", { name: `Filter ${column}` });
};

/** Picks a choice, by the start of its label (choices may end in a count). */
export async function pick(page: Page, column: string, choice: string) {
  await (await panel(page, column)).getByRole("button", { name: new RegExp(`^${choice}`) }).click();
}

/** Types into a column's text filter and applies it; "" clears it. */
export async function search(page: Page, column: string, text: string) {
  const p = await panel(page, column);
  await p.getByRole("searchbox").fill(text);
  await p.getByRole("button", { name: "Apply" }).click();
}

/** Sets a column's day range; "" leaves an end open. */
export async function days(page: Page, column: string, from: string, to = "") {
  const p = await panel(page, column);
  await p.getByLabel("From").fill(from);
  await p.getByLabel("To").fill(to);
  await p.getByRole("button", { name: "Apply" }).click();
}
