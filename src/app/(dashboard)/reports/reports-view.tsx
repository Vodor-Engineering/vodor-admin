"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import LoadError from "@/components/load-error";
import { ApiError, salesQuery } from "@/lib/api";
import { dayOf, dayStart, taka } from "@/lib/format";
import { alertBox, eyebrow, fieldLabel, filterPill, input, pageTitle, smallButton, table, tableBox, td, th } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";

const presets = [7, 30, 90];
const longDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

// ?from=&to= are Dhaka days (YYYY-MM-DD), both included; none means the last 30 days.
export default function ReportsView() {
  const { params, set } = useUrlState();
  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;
  const report = useQuery(salesQuery({ from, to }));
  const [today] = useState(() => dayOf(new Date()));
  const r = report.data;
  const shownFrom = from ?? r?.from ?? "";
  const shownTo = to ?? r?.to ?? "";

  return (
    <section className="flex max-w-5xl flex-col gap-8">
      <header>
        <p className={eyebrow}>Reports</p>
        <h1 className={`${pageTitle} mt-2`}>Sales</h1>
        <p className="mt-2 text-sm">
          Orders by the day they were placed, Dhaka time. Sales leaves out cancelled orders; revenue counts completed
          ones only, the cash collected.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div role="group" aria-label="Range" className="flex flex-wrap gap-2">
          {presets.map((n) => {
            const start = dayOf(dayStart(today, 1 - n));
            return (
              <button
                key={n}
                type="button"
                aria-pressed={r?.from === start && r?.to === today}
                onClick={() => set({ from: start, to: today })}
                className={filterPill}
              >
                Last {n} days
              </button>
            );
          })}
        </div>
        {/* Applies on Enter or Show, like SearchBox. key: a new range from the URL or a preset resets the fields. */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            set({ from: String(f.get("from")), to: String(f.get("to")) });
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>From</span>
            <input key={shownFrom} name="from" type="date" defaultValue={shownFrom} className={`${input} w-40`} />
          </label>
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>To</span>
            <input key={shownTo} name="to" type="date" defaultValue={shownTo} className={`${input} w-40`} />
          </label>
          <button type="submit" className={`${smallButton} h-11`}>
            Show
          </button>
        </form>
      </div>

      {report.isPending ? (
        <p className="text-sm text-sand-ink">Loading…</p>
      ) : report.isError ? (
        report.error instanceof ApiError && report.error.status === 400 ? (
          <p role="alert" className={alertBox}>
            {report.error.message}
          </p>
        ) : (
          <LoadError error={report.error} retry={report.refetch} />
        )
      ) : (
        <div className={`flex flex-col gap-8 transition-opacity ${report.isPlaceholderData ? "opacity-60" : ""}`}>
          <ul className="grid gap-3 sm:grid-cols-3">
            {[
              ["Orders", `${report.data.total.orders}`, "placed, cancelled ones left out"],
              ["Sales", taka(report.data.total.sales), "the value of those orders"],
              ["Revenue", taka(report.data.total.revenue), "cash collected from completed orders"],
            ].map(([label, value, note]) => (
              <li key={label} className="flex flex-col gap-1 border border-line bg-surface p-5">
                <span className="text-[11px] font-medium tracking-[0.12em] text-sand-ink uppercase">{label}</span>
                <span className="font-dosis text-3xl font-light text-ink">{value}</span>
                <span className="text-xs text-sand-ink">{note}</span>
              </li>
            ))}
          </ul>

          <div className={tableBox}>
            <table className={table}>
              <caption className="sr-only">Sales by day, newest first</caption>
              <thead className="border-b border-line">
                <tr>
                  {["Day", "Orders", "Sales", "Revenue"].map((h) => (
                    <th key={h} scope="col" className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.data.days.toReversed().map((d) => (
                  <tr
                    key={d.date}
                    className={`border-b border-line last:border-0 ${d.orders ? "" : "text-sand-ink"}`}
                  >
                    <td className={`${td} font-normal whitespace-nowrap`}>{longDay.format(dayStart(d.date))}</td>
                    <td data-label="Orders" className={td}>{d.orders}</td>
                    <td data-label="Sales" className={td}>{taka(d.sales)}</td>
                    <td data-label="Revenue" className={td}>{taka(d.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
