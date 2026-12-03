// Shared Tailwind classes, copied from the vent-sports admin's shadcn components
// (new-york): rounded fields and buttons, orange primary, sentence-case labels.
const focusRing = "outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

export const input = `h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-xs transition-[color,box-shadow] placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm ${focusRing}`;

export const fieldLabel = "text-sm leading-none font-medium text-foreground";

const button = `inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 ${focusRing}`;

export const primaryButton = `${button} h-9 bg-primary px-4 py-2 text-primary-foreground hover:bg-primary/90`;

// vent's "outline" button.
export const secondaryButton = `${button} h-9 border bg-background px-4 py-2 shadow-xs hover:bg-accent hover:text-accent-foreground`;

export const dangerButton = `${button} h-9 bg-destructive px-4 py-2 text-white hover:bg-destructive/90`;

export const smallButton = `${button} h-8 gap-1.5 border bg-background px-3 shadow-xs hover:bg-accent hover:text-accent-foreground`;

// A checkbox / radio chip: <label className={toggleLabel}><input className={toggleInput} /><span className={toggle}>.
// The input is invisible but covers the chip, so a click anywhere on it hits the real control.
export const toggleLabel = "relative inline-flex";
export const toggleInput = "peer absolute inset-0 z-10 cursor-pointer opacity-0 disabled:cursor-default";
export const toggle =
  "inline-flex h-8 items-center rounded-md border bg-background px-3 text-sm font-medium capitalize shadow-xs transition-colors peer-hover:bg-accent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:peer-hover:bg-primary/90 peer-focus-visible:border-ring peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50 peer-disabled:opacity-50";

export const alertBox = "rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700";

export const eyebrow = "text-sm text-muted-foreground";

export const pageTitle = "text-2xl font-bold text-foreground";

// Lists: <div className={tableBox}><table className={table}> with th / td cells.
// relative: keeps the sr-only "Actions" header inside the scroll box, so it can't widen the page.
// On phones each row is a card (card-table in globals.css): give every td but the
// first (the card's title) and the actions cell a data-label with its column name.
export const tableBox =
  "relative overflow-x-auto rounded-xl border bg-card shadow-sm max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:shadow-none";
export const table = "card-table w-full text-left text-sm";
export const th = "h-10 px-4 align-middle font-medium whitespace-nowrap text-foreground";
export const td = "px-4 py-3 align-middle";

// A filter button: a <button aria-pressed> that turns orange when pressed (vent's outline / default sm buttons).
export const filterPill = `${button} h-8 border bg-background px-3 capitalize shadow-xs hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground`;

export const badge =
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap capitalize";

// vent's order status colours.
export const statusBadge = {
  pending: `${badge} bg-yellow-100 text-yellow-800`,
  processing: `${badge} bg-blue-100 text-blue-800`,
  shipped: `${badge} bg-purple-100 text-purple-800`,
  completed: `${badge} bg-green-100 text-green-800`,
  cancelled: `${badge} bg-red-100 text-red-800`,
  returned: `${badge} bg-orange-100 text-orange-800`,
};

export const sectionTitle = "leading-none font-semibold text-foreground";

// vent's card and dialog title.
export const card = "rounded-xl border bg-card shadow-sm";
export const dialogTitle = "text-lg leading-none font-semibold";
