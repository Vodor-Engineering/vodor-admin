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
