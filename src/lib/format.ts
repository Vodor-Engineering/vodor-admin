// Whole taka, e.g. ৳1,250.
export const taka = (n: number) => `৳${n.toLocaleString("en-US")}`;

// Shop time, whatever the staff member's computer is set to.
const dhaka = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
export const dateTime = (iso: string) => dhaka.format(new Date(iso));

// "Color: Red · Size: M"
export const attrsLabel = (attrs: Record<string, string>) =>
  Object.entries(attrs)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" · ");

// "Linen Shirt (Navy)" → "linen-shirt-navy", the API's slug format.
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Calendar days in shop time. Bangladesh has no daylight saving, so a Dhaka day
// always starts at 00:00 +06:00.
const dhakaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }); // YYYY-MM-DD
export const dayOf = (t: Date | string) => dhakaDay.format(new Date(t));
export const dayStart = (day: string, plusDays = 0) =>
  new Date(Date.parse(`${day}T00:00:00+06:00`) + plusDays * 86_400_000);
const dhakaDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" });
export const date = (t: Date | string) => dhakaDate.format(new Date(t));
// A report day (YYYY-MM-DD), e.g. "Tue, 1 Dec 2026".
const longDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});
export const dayLabel = (day: string) => longDay.format(dayStart(day));
