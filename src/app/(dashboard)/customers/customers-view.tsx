"use client";

import { useQuery } from "@tanstack/react-query";
import { ChoiceFilter, DateFilter, NoMatch, TextFilter, Th } from "@/components/column-filter";
import LoadError from "@/components/load-error";
import Pager from "@/components/pager";
import { customersQuery } from "@/lib/api";
import { dateTime, taka } from "@/lib/format";
import { eyebrow, pageTitle, smallButton, table, tableBox, td, th } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";
import CustomerDialog from "./customer-dialog";

const orderCounts = [
  ["Any", ""],
  ["2 or more (repeat buyers)", "true"],
] as const;

// ?repeat, ?q, ?from, ?to and ?page filter the list, from the column headers; ?id opens that customer.
export default function CustomersView() {
  const { params, page, set } = useUrlState();
  const q = params.get("q") ?? "";
  const repeat = params.get("repeat") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const id = params.get("id");
  const list = useQuery(customersQuery({ q, repeat, from, to, page }));
  const filtered = !!(q || repeat || from || to);

  return (
    <section className="flex flex-col gap-8">
      <header>
        <p className={eyebrow}>People</p>
        <h1 className={`${pageTitle} mt-2`}>Customers</h1>
        <p className="mt-2 text-sm">Everyone who has ordered, one record per phone number.</p>
      </header>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : !filtered && list.data.customers.length === 0 ? (
        <p className="text-sm">No customers yet.</p>
      ) : (
        <>
          <div className={tableBox}>
            <table className={table}>
              <thead className="border-b border-border">
                <tr>
                  <Th filter={<TextFilter column="Name" label="Name or phone" value={q} onChange={(v) => set({ q: v, page: null })} />}>
                    Name
                  </Th>
                  <Th>Phone</Th>
                  <Th>Address</Th>
                  <Th filter={<ChoiceFilter column="Orders" options={orderCounts} value={repeat} onChange={(v) => set({ repeat: v, page: null })} />}>
                    Orders
                  </Th>
                  <Th>Spent</Th>
                  <Th filter={<DateFilter column="Since" from={from} to={to} onChange={(from, to) => set({ from, to, page: null })} />}>
                    Since
                  </Th>
                  <th scope="col" className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.data.customers.length === 0 && (
                  <NoMatch span={7} what="customers" onClear={() => set({ q: null, repeat: null, from: null, to: null, page: null })} />
                )}
                {list.data.customers.map((c) => (
                  <tr key={c.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
                    <td className={`${td} font-medium`}>{c.name}</td>
                    <td data-label="Phone" className={`${td} whitespace-nowrap`}>{c.phone}</td>
                    <td data-label="Address" className={`${td} md:max-w-64 md:truncate`} title={c.address}>
                      {c.address}
                    </td>
                    <td data-label="Orders" className={td}>{c.orders}</td>
                    <td data-label="Spent" className={`${td} whitespace-nowrap`}>{taka(c.spent)}</td>
                    <td data-label="Since" className={`${td} whitespace-nowrap text-muted-foreground`}>{dateTime(c.created_at)}</td>
                    <td className={`${td} text-right`}>
                      <button type="button" onClick={() => set({ id: c.id })} className={smallButton}>
                        View<span className="sr-only"> {c.name}</span>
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

      {id && <CustomerDialog key={id} id={id} onClose={() => set({ id: null })} />}
    </section>
  );
}
