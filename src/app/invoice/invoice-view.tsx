"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import LoadError from "@/components/load-error";
import Logo from "@/components/logo";
import { orderQuery, siteQuery } from "@/lib/api";
import { attrsLabel, dateTime, taka } from "@/lib/format";
import { card, primaryButton } from "@/lib/styles";

// ?id=<order id>: the order as a printable invoice, with the store's details from the shop's settings.
export default function InvoiceView() {
  const id = useSearchParams().get("id") ?? "";
  const order = useQuery({ ...orderQuery(id), enabled: !!id });
  const site = useQuery(siteQuery);
  const o = order.data;
  const s = site.data;
  const error = order.error ?? site.error;

  if (!id) return <p className="p-8 text-sm">No order chosen.</p>;
  if (error) {
    return (
      <div className="p-8">
        <LoadError error={error} retry={() => (order.isError ? order.refetch() : site.refetch())} />
      </div>
    );
  }
  if (!o || !s) return <p className="p-8 text-sm text-muted-foreground">Loading…</p>;

  const th = "py-2 text-left font-medium";
  return (
    <main className="flex flex-col items-center gap-6 px-4 py-8 print:p-0">
      <button type="button" onClick={() => window.print()} className={`${primaryButton} print:hidden`}>
        Print
      </button>
      <article className={`${card} flex w-full max-w-2xl flex-col gap-8 p-6 text-sm md:p-10 print:max-w-none print:border-0 print:p-0 print:shadow-none`}>
        <header className="flex flex-wrap justify-between gap-6">
          <div>
            <Logo className="h-10 text-foreground [print-color-adjust:exact]" />
            <p className="mt-3 font-medium">{s.store_name}</p>
            {s.address && <p className="whitespace-pre-line">{s.address}</p>}
            {[s.phone, s.email].filter(Boolean).join(" · ")}
          </div>
          <div className="sm:text-right">
            <h1 className="text-2xl font-bold">Invoice</h1>
            <p className="mt-1">Order #{o.number}</p>
            <p className="text-muted-foreground">{dateTime(o.created_at)}</p>
          </div>
        </header>

        <section>
          <h2 className="font-semibold">Deliver to</h2>
          <p className="mt-1">{o.name}</p>
          <p>{o.phone}</p>
          <p className="whitespace-pre-line">{o.address}</p>
          <p>{o.zone}</p>
          {o.note && <p className="mt-2">Note: {o.note}</p>}
        </section>

        <table className="w-full border-collapse">
          <thead className="border-b border-border">
            <tr>
              <th scope="col" className={th}>Item</th>
              <th scope="col" className={`${th} text-right!`}>Qty</th>
              <th scope="col" className={`${th} text-right!`}>Price</th>
              <th scope="col" className={`${th} text-right!`}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {o.items?.map((it) => (
              <tr key={it.id} className="border-b border-border align-top">
                <td className="py-2 pr-3">
                  {it.title}
                  {Object.keys(it.attrs).length > 0 && (
                    <span className="block text-xs text-muted-foreground">{attrsLabel(it.attrs)}</span>
                  )}
                </td>
                <td className="py-2 text-right">{it.quantity}</td>
                <td className="py-2 pl-3 text-right whitespace-nowrap">{taka(it.price)}</td>
                <td className="py-2 pl-3 text-right whitespace-nowrap">{taka(it.quantity * it.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1">
          <dt>Subtotal</dt>
          <dd className="text-right">{taka(o.subtotal)}</dd>
          {o.discount > 0 && (
            <>
              <dt>Discount ({o.coupon_code})</dt>
              <dd className="text-right">−{taka(o.discount)}</dd>
            </>
          )}
          <dt>Shipping</dt>
          <dd className="text-right">{taka(o.shipping_fee)}</dd>
          <hr className="col-span-2 my-1 border-border" />
          <dt className="font-semibold">Total, cash on delivery</dt>
          <dd className="text-right font-semibold">{taka(o.total)}</dd>
        </dl>

        <p className="text-center text-muted-foreground">Thank you for shopping with {s.store_name}.</p>
      </article>
    </main>
  );
}
