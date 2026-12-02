"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import LoadError from "@/components/load-error";
import { ApiError, salesQuery, type SalesReport } from "@/lib/api";
import { dayLabel, dayOf, dayStart, taka } from "@/lib/format";
import {
  alertBox,
  eyebrow,
  fieldLabel,
  filterPill,
  input,
  pageTitle,
  sectionTitle,
  smallButton,
  table,
  tableBox,
  td,
  th,
} from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";
import SalesChart from "./sales-chart";

const presets = [7, 30, 90];

// The report as a spreadsheet: a row per day, oldest first, plain numbers so
// they add up. CRLF line ends, as RFC 4180 and Excel expect.
const downloadCsv = (r: SalesReport) => {
  const rows = ["Date,Orders,Sales (taka),Revenue (taka)", ...r.days.map((d) => `${d.date},${d.orders},${d.sales},${d.revenue}`)];
  const url = URL.createObjectURL(new Blob([rows.join("\r\n") + "\r\n"], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `vodor-sales-${r.from}-to-${r.to}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url)); // once the download has started
};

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
    <section className="flex flex-col gap-8">
      <header>
        <p className={eyebrow}>Reports</p>
        <h1 className={`${pageTitle} mt-2`}>Sales</h1>
        <p className="mt-2 text-sm">
          Orders by the day they were placed, Dhaka time. Sales leaves out cancelled and returned orders; revenue counts completed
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
          <button type="submit" className={`${smallButton} h-9`}>
            Show
          </button>
        </form>
      </div>

      {report.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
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
              ["Orders", `${report.data.total.orders}`, "placed, cancelled and returned left out"],
              ["Sales", taka(report.data.total.sales), "the value of those orders"],
              ["Revenue", taka(report.data.total.revenue), "cash collected from completed orders"],
            ].map(([label, value, note]) => (
              <li key={label} className="flex flex-col gap-1 rounded-xl border bg-card shadow-sm p-5">
                <span className="text-sm font-medium text-muted-foreground">{label}</span>
                <span className="text-2xl font-bold text-foreground">{value}</span>
                <span className="text-xs text-muted-foreground">{note}</span>
              </li>
            ))}
          </ul>

          <figure className="flex flex-col gap-4 rounded-xl border bg-card shadow-sm p-5">
            <figcaption className="flex flex-wrap items-center justify-between gap-3">
              <h2 className={sectionTitle}>Sales by day</h2>
              <button
                type="button"
                disabled={report.isPlaceholderData}
                onClick={() => downloadCsv(report.data)}
                className={smallButton}
              >
                Download CSV
              </button>
            </figcaption>
            <SalesChart days={report.data.days} />
          </figure>

          <div className={tableBox}>
            <table className={table}>
              <caption className="sr-only">Sales by day, newest first</caption>
              <thead className="border-b border-border">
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
                    className={`border-b border-border transition-colors last:border-0 hover:bg-muted/50 ${d.orders ? "" : "text-muted-foreground"}`}
                  >
                    <td className={`${td} font-medium whitespace-nowrap`}>{dayLabel(d.date)}</td>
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
