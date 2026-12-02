"use client";

import { useQuery } from "@tanstack/react-query";
import { ChoiceFilter, DateFilter, NoMatch, TextFilter, Th } from "@/components/column-filter";
import LoadError from "@/components/load-error";
import Pager from "@/components/pager";
import { orderStatuses, ordersQuery, siteQuery } from "@/lib/api";
import { dateTime, taka } from "@/lib/format";
import { eyebrow, pageTitle, smallButton, statusBadge, table, tableBox, td, th } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";
import OrderDialog from "./order-dialog";

const statusOptions = [["All", ""], ...orderStatuses.map((s) => [s[0].toUpperCase() + s.slice(1), s] as const)] as const;

// ?status, ?zone, ?q, ?from, ?to and ?page filter the list, from the column headers; ?id opens
// that order. ?q is the API's one search: "#12" finds an order number, anything else a name or phone.
export default function OrdersView() {
  const { params, page, set } = useUrlState();
  const status = params.get("status") ?? "";
  const q = params.get("q") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const zone = params.get("zone") ?? "";
  const id = params.get("id");
  const list = useQuery(ordersQuery({ status, zone, q, from, to, page }));
  const zones = useQuery(siteQuery).data?.shipping_zones;
  const counts = list.data?.counts;
  const number = q.startsWith("#") ? q.slice(1) : "";
  const who = q.startsWith("#") ? "" : q;
  const filtered = !!(status || zone || q || from || to);

  return (
    <section className="flex flex-col gap-8">
      <header>
        <p className={eyebrow}>Sales</p>
        <h1 className={`${pageTitle} mt-2`}>Orders</h1>
        <p className="mt-2 text-sm">Cash on delivery orders from the shop, newest first.</p>
      </header>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : !filtered && list.data.orders.length === 0 ? (
        <p className="text-sm">No orders yet.</p>
      ) : (
        <>
          <div className={tableBox}>
            <table className={table}>
              <thead className="border-b border-border">
                <tr>
                  <Th
                    filter={
                      <TextFilter
                        column="Order"
                        label="Order number"
                        value={number}
                        onChange={(v) => set({ q: v && `#${v.replace(/^#/, "")}`, page: null })}
                      />
                    }
                  >
                    Order
                  </Th>
                  <Th filter={<DateFilter column="Placed" from={from} to={to} onChange={(from, to) => set({ from, to, page: null })} />}>
                    Placed
                  </Th>
                  <Th filter={<TextFilter column="Customer" label="Name or phone" value={who} onChange={(v) => set({ q: v, page: null })} />}>
                    Customer
                  </Th>
                  <Th
                    filter={
                      <ChoiceFilter
                        column="Zone"
                        options={[["All areas", ""], ...(zones ?? []).map((z) => [z.name, z.name] as const)]}
                        value={zone}
                        onChange={(v) => set({ zone: v, page: null })}
                      />
                    }
                  >
                    Zone
                  </Th>
                  <Th>Total</Th>
                  <Th
                    filter={
                      <ChoiceFilter
                        column="Status"
                        options={statusOptions}
                        value={status}
                        counts={counts && { ...counts, "": Object.values(counts).reduce((a, b) => a + b, 0) }}
                        onChange={(v) => set({ status: v, page: null })}
                      />
                    }
                  >
                    Status
                  </Th>
                  <th scope="col" className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.data.orders.length === 0 && (
                  <NoMatch span={7} what="orders" onClear={() => set({ status: null, zone: null, q: null, from: null, to: null, page: null })} />
                )}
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
