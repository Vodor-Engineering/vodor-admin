"use client";

import { ListFilter } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { fieldLabel, input, smallButton, th } from "@/lib/styles";

// A table column's filter: a funnel beside the column name opens a small panel under it. The
// browser's popover gives Esc, closing on an outside click, and the top layer (so the table's
// scroll box can't clip it); this only places the panel and focuses its first control. On
// phones the header shows as a row of these columns (card-table in globals.css).
function ColumnFilter({
  column,
  active,
  children,
}: {
  column: string;
  active: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = panel.current!;
    const place = () => {
      const r = button.current!.getBoundingClientRect();
      p.style.top = `${r.bottom + 4}px`;
      p.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - p.offsetWidth - 8))}px`;
    };
    const stop = () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
    const onToggle = (e: Event) => {
      if ((e as ToggleEvent).newState !== "open") return stop();
      place();
      p.querySelector<HTMLElement>("[aria-pressed=true], input, button")?.focus();
      window.addEventListener("scroll", place, true); // the page or the table's own scroll box
      window.addEventListener("resize", place);
    };
    p.addEventListener("toggle", onToggle);
    return () => {
      p.removeEventListener("toggle", onToggle);
      stop();
    };
  }, []);

  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        data-column-filter
        aria-label={`Filter ${column}${active ? " (on)" : ""}`}
        className={`inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
          active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
        }`}
      >
        <ListFilter className="size-3.5" aria-hidden />
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={`Filter ${column}`}
        className="fixed inset-auto m-0 w-60 rounded-lg border bg-background p-2 text-left text-sm font-normal whitespace-normal text-foreground shadow-lg"
      >
        {children(() => document.getElementById(id)?.hidePopover())}
      </div>
    </>
  );
}

/** One choice applies at once; "" is the choice that doesn't filter. counts, when given, show how many rows each keeps. */
export function ChoiceFilter({
  column,
  options,
  value,
  counts,
  onChange,
}: {
  column: string;
  options: readonly (readonly [label: string, value: string])[];
  value: string;
  counts?: Record<string, number>;
  onChange: (value: string) => void;
}) {
  return (
    <ColumnFilter column={column} active={value !== ""}>
      {(close) => (
        <div className="flex flex-col">
          {options.map(([label, v]) => (
            <button
              key={v}
              type="button"
              aria-pressed={value === v}
              onClick={() => {
                onChange(v);
                close();
              }}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent aria-pressed:font-medium aria-pressed:text-primary"
            >
              <span className="flex-1">{label}</span>
              {counts && <span className="text-xs tabular-nums text-muted-foreground">{counts[v] ?? 0}</span>}
            </button>
          ))}
        </div>
      )}
    </ColumnFilter>
  );
}

/** Text the column must contain; applies on Enter or Apply. */
export function TextFilter({
  column,
  label,
  value,
  onChange,
}: {
  column: string;
  label: string; // what to type, like "Name or phone"
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <ColumnFilter column={column} active={!!value}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onChange(String(new FormData(e.currentTarget).get("q")).trim());
            close();
          }}
          className="flex flex-col gap-2 p-1"
        >
          <input key={value} name="q" type="search" aria-label={label} placeholder={label} defaultValue={value} className={`${input} h-8`} />
          <Buttons
            active={!!value}
            onClear={() => {
              onChange("");
              close();
            }}
          />
        </form>
      )}
    </ColumnFilter>
  );
}

/** Two Dhaka days, both included, either may be empty. */
export function DateFilter({
  column,
  from,
  to,
  onChange,
}: {
  column: string;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  return (
    <ColumnFilter column={column} active={!!(from || to)}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            onChange(String(f.get("from")), String(f.get("to")));
            close();
          }}
          className="flex flex-col gap-2 p-1"
        >
          <label className="flex flex-col gap-1">
            <span className={fieldLabel}>From</span>
            <input key={from} name="from" type="date" defaultValue={from} className={`${input} h-8`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={fieldLabel}>To</span>
            <input key={to} name="to" type="date" defaultValue={to} className={`${input} h-8`} />
          </label>
          <Buttons
            active={!!(from || to)}
            onClear={() => {
              onChange("", "");
              close();
            }}
          />
        </form>
      )}
    </ColumnFilter>
  );
}

function Buttons({ active, onClear }: { active: boolean; onClear: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="submit" className={smallButton}>
        Apply
      </button>
      {active && (
        <button type="button" onClick={onClear} className="cursor-pointer text-xs underline underline-offset-4">
          Clear
        </button>
      )}
    </div>
  );
}

/** A column header: its name, and its filter if it has one. */
export function Th({ children, filter }: { children: ReactNode; filter?: ReactNode }) {
  return (
    <th scope="col" className={th}>
      <span className="inline-flex items-center gap-1">
        {children}
        {filter}
      </span>
    </th>
  );
}

/** The one row of a table whose filters left nothing, with a way back to everything. */
export function NoMatch({ span, what, onClear }: { span: number; what: string; onClear: () => void }) {
  return (
    <tr>
      <td colSpan={span} className="px-4 py-8 text-center text-muted-foreground">
        No {what} match.{" "}
        <button type="button" onClick={onClear} className="cursor-pointer text-foreground underline underline-offset-4">
          Clear filters
        </button>
      </td>
    </tr>
  );
}
