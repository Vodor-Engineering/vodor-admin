// Shared Tailwind classes, styled after the shop: square fields, pill buttons in
// navy, small uppercase labels.
export const input =
  "h-11 w-full border border-ink/30 bg-white/70 px-4 text-[15px] font-normal text-ink outline-none transition-colors placeholder:text-ink/40 hover:border-ink/50 focus:border-navy focus:bg-white";

export const fieldLabel = "text-[11px] font-medium uppercase tracking-[0.12em] text-sand-ink";

const pill =
  "inline-flex cursor-pointer items-center justify-center rounded-full uppercase tracking-[0.06em] transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

export const primaryButton = `${pill} h-11 bg-navy px-7 text-sm text-light`;

export const secondaryButton = `${pill} h-11 border border-ink px-7 text-sm text-ink`;

export const smallButton = `${pill} h-8 border border-ink/40 px-4 text-xs text-ink`;

// A pill checkbox / radio: <label className={toggleLabel}><input className={toggleInput} /><span className={toggle}>.
// The input is invisible but covers the pill, so a click anywhere on it hits the real control.
export const toggleLabel = "relative inline-flex";
export const toggleInput = "peer absolute inset-0 z-10 cursor-pointer opacity-0 disabled:cursor-default";
export const toggle =
  "inline-flex h-9 items-center rounded-full border border-ink/40 px-4 text-sm capitalize transition-colors peer-hover:border-ink peer-checked:border-navy peer-checked:bg-navy peer-checked:text-light peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy peer-disabled:opacity-50";

export const alertBox = "border-l-2 border-danger bg-danger-bg px-4 py-3 text-sm text-ink";

export const eyebrow = "text-[11px] font-medium uppercase tracking-[0.2em] text-sand-ink";

export const pageTitle = "font-dosis text-3xl font-light tracking-wide text-ink";

// Lists: <div className={tableBox}><table className={table}> with th / td cells.
// relative: keeps the sr-only "Actions" header inside the scroll box, so it can't widen the page.
// On phones each row is a card (card-table in globals.css): give every td but the
// first (the card's title) and the actions cell a data-label with its column name.
export const tableBox = "relative overflow-x-auto border border-line bg-surface max-md:border-0 max-md:bg-transparent";
export const table = "card-table w-full text-left text-sm";
export const th = "px-4 py-3 text-[11px] font-medium tracking-[0.12em] text-sand-ink uppercase";
export const td = "px-4 py-4 align-middle";

// A filter pill: a <button aria-pressed> that turns navy when pressed.
export const filterPill =
  "inline-flex h-9 cursor-pointer items-center rounded-full border border-ink/40 px-4 text-sm capitalize transition-colors hover:border-ink aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

export const badge = "inline-block rounded-full px-3 py-1 text-[11px] tracking-[0.08em] whitespace-nowrap uppercase";

export const statusBadge = {
  pending: `${badge} bg-sand text-sand-ink`,
  processing: `${badge} border border-navy text-navy`,
  completed: `${badge} bg-navy text-light`,
  cancelled: `${badge} bg-danger-bg text-danger`,
};

export const sectionTitle = "font-dosis text-lg font-light tracking-[0.08em] uppercase";
