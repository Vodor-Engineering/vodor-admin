"use client";

import { useQuery } from "@tanstack/react-query";
import LoadError from "@/components/load-error";
import Pager from "@/components/pager";
import SearchBox from "@/components/search-box";
import { orderStatuses, ordersQuery } from "@/lib/api";
import { dateTime, taka } from "@/lib/format";
import { eyebrow, fieldLabel, filterPill, input, pageTitle, smallButton, statusBadge, table, tableBox, td, th } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";
import OrderDialog from "./order-dialog";

// ?status, ?q, ?from, ?to and ?page filter the list; ?id opens that order.
export default function OrdersView() {
  const { params, page, set } = useUrlState();
  const status = params.get("status") ?? "";
  const q = params.get("q") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const id = params.get("id");
  const list = useQuery(ordersQuery({ status, q, from, to, page }));
  const counts = list.data?.counts;

  return (
    <section className="flex flex-col gap-8">
      <header>
        <p className={eyebrow}>Sales</p>
        <h1 className={`${pageTitle} mt-2`}>Orders</h1>
        <p className="mt-2 text-sm">Cash on delivery orders from the shop, newest first.</p>
      </header>

      <div className="flex flex-col gap-4">
        <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
          {["", ...orderStatuses].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => set({ status: s, page: null })}
              className={filterPill}
            >
              {s || "All"}{" "}
              {counts && (
                <span className="tabular-nums opacity-70">
                  {s ? (counts[s] ?? 0) : Object.values(counts).reduce((a, b) => a + b, 0)}
                </span>
              )}
            </button>
          ))}
        </div>
        <SearchBox
          value={q}
          label="Search orders"
          placeholder="#order number, phone or name"
          onSearch={(v) => set({ q: v, page: null })}
        />
        {/* Applies on Enter or Show, like SearchBox. key: a range from the URL resets the fields. */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            set({ from: String(f.get("from")), to: String(f.get("to")), page: null });
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Placed from</span>
            <input key={from} name="from" type="date" defaultValue={from} className={`${input} w-40`} />
          </label>
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>To</span>
            <input key={to} name="to" type="date" defaultValue={to} className={`${input} w-40`} />
          </label>
          <button type="submit" className={`${smallButton} h-9`}>
            Show
          </button>
          {(from || to) && (
            <button type="button" onClick={() => set({ from: null, to: null, page: null })} className={`${smallButton} h-9`}>
              Any day
            </button>
          )}
        </form>
      </div>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : list.data.orders.length === 0 ? (
        <p className="text-sm">No orders{status || q || from || to ? " match" : " yet"}.</p>
      ) : (
        <>
          <div className={tableBox}>
            <table className={table}>
              <thead className="border-b border-border">
                <tr>
                  {["Order", "Placed", "Customer", "Zone", "Total", "Status"].map((h) => (
                    <th key={h} scope="col" className={th}>
                      {h}
                    </th>
                  ))}
                  <th scope="col" className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.data.orders.map((o) => (
                  <tr key={o.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
                    <td className={`${td} font-medium`}>#{o.number}</td>
                    <td data-label="Placed" className={`${td} whitespace-nowrap`}>{dateTime(o.created_at)}</td>
                    <td data-label="Customer" className={td}>
                      {o.name}
                      <span className="block text-xs text-muted-foreground">{o.phone}</span>
                    </td>
                    <td data-label="Zone" className={td}>{o.zone}</td>
                    <td data-label="Total" className={`${td} whitespace-nowrap`}>{taka(o.total)}</td>
                    <td data-label="Status" className={td}>
                      <span className={statusBadge[o.status]}>{o.status}</span>
                    </td>
                    <td className={`${td} text-right`}>
                      <button type="button" onClick={() => set({ id: o.id })} className={smallButton}>
                        View<span className="sr-only"> order #{o.number}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager meta={list.data.meta} onPage={(p) => set({ page: p })} />
        </>
      )}

      {id && <OrderDialog key={id} id={id} onClose={() => set({ id: null })} />}
    </section>
  );
}
