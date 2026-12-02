"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import ConfirmDialog from "@/components/confirm-dialog";
import LoadError from "@/components/load-error";
import Modal from "@/components/modal";
import OrderEdit from "./order-edit";
import { addOrderNote, ApiError, meQuery, orderQuery, setOrderStatus, type Order, type OrderStatus } from "@/lib/api";
import { attrsLabel, dateTime, taka } from "@/lib/format";
import { alertBox, dangerButton, fieldLabel, input, primaryButton, secondaryButton, sectionTitle, smallButton, statusBadge } from "@/lib/styles";

// Where an order can go next; completed and cancelled are final. Mirrors
// order.next in vodor-backend, which enforces it.
const next: Partial<Record<OrderStatus, OrderStatus[]>> = {
  pending: ["processing", "shipped", "completed", "cancelled"],
  processing: ["shipped", "completed", "cancelled"],
  shipped: ["completed", "returned"],
};

const actionLabel: Record<OrderStatus, string> = {
  pending: "",
  processing: "Mark processing",
  shipped: "Mark shipped",
  completed: "Mark completed",
  cancelled: "Cancel order",
  returned: "Mark returned",
};

// These put the stock back and can't be undone, so they ask first.
const asks: Partial<Record<OrderStatus, { title: (n: number) => string; action: string }>> = {
  cancelled: { title: (n) => `Cancel order #${n}?`, action: "Cancel order" },
  returned: { title: (n) => `Mark order #${n} returned?`, action: "Mark returned" },
};

export default function OrderDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const order = useQuery(orderQuery(id));
  const o = order.data;
  return (
    <Modal label={o ? `Order #${o.number}` : "Order"} onClose={onClose}>
      <div className="flex flex-col gap-6 p-6 md:p-8">
        {o ? (
          <OrderDetails o={o} />
        ) : order.isError ? (
          <LoadError error={order.error} retry={order.refetch} />
        ) : (
          <p className="text-sm text-muted-foreground">Loading…</p>
        )}
        <form method="dialog" className="border-t border-border pt-6">
          <button className={secondaryButton}>Close</button>
        </form>
      </div>
    </Modal>
  );
}

function OrderDetails({ o }: { o: Order }) {
  const queryClient = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const [confirming, setConfirming] = useState<OrderStatus | null>(null); // a status that asks first
  const [editing, setEditing] = useState(false);
  const editable = o.status === "pending" || o.status === "processing"; // not yet with the courier
  const move = useMutation({
    mutationFn: (s: OrderStatus) => setOrderStatus(o.id, s),
    onSuccess: (saved) => {
      queryClient.setQueryData(orderQuery(o.id).queryKey, saved);
      // Lists, counts and a customer's totals all change with the status.
      for (const key of [["orders"], ["customers"], ["dashboard"]]) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });

  return (
    <>
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg leading-none font-semibold">Order #{o.number}</h2>
        <span className={statusBadge[o.status]}>{o.status}</span>
        <div className="ml-auto flex gap-2">
          {editable && !editing && (
            <button type="button" onClick={() => setEditing(true)} className={smallButton}>
              Edit order
            </button>
          )}
          <Link href={`/invoice?id=${o.id}`} target="_blank" className={smallButton}>
            Print invoice
          </Link>
        </div>
        <p className="w-full text-sm text-muted-foreground">Placed {dateTime(o.created_at)}</p>
      </header>

      {editing ? (
        <OrderEdit o={o} onDone={() => setEditing(false)} />
      ) : (
        <>
          <div className="grid gap-6 text-sm sm:grid-cols-2">
            <div>
              <h3 className={sectionTitle}>Deliver to</h3>
              <p className="mt-2 font-medium">{o.name}</p>
              <p>
                <a href={`tel:${o.phone}`} className="underline underline-offset-4">
                  {o.phone}
                </a>
              </p>
              <p className="mt-1 whitespace-pre-line">{o.address}</p>
              <p className="mt-1 text-muted-foreground">{o.zone}</p>
              {me?.sections.includes("customers") && (
                <Link href={`/customers?id=${o.customer_id}`} className="mt-2 inline-block text-xs underline underline-offset-4">
                  Customer&apos;s orders
                </Link>
              )}
            </div>
            {o.note && (
              <div>
                <h3 className={sectionTitle}>Buyer&apos;s note</h3>
                <p className="mt-2 whitespace-pre-line">{o.note}</p>
              </div>
            )}
          </div>

          <div>
            <h3 className={sectionTitle}>Items</h3>
            <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
              {o.items?.map((it) => (
                <li key={it.id} className="flex items-center gap-3 py-3">
                  {it.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- already a small WebP, nothing to optimise
                    <img src={it.image} alt="" className="size-14 shrink-0 rounded-md border border-border object-cover" />
                  ) : (
                    <span className="size-14 shrink-0 rounded-md border border-border bg-muted" />
                  )}
                  <span className="mr-auto">
                    <span className="font-medium">{it.title}</span>
                    {Object.keys(it.attrs).length > 0 && (
                      <span className="block text-xs text-muted-foreground">{attrsLabel(it.attrs)}</span>
                    )}
                  </span>
                  <span className="whitespace-nowrap">
                    {it.quantity} × {taka(it.price)} = {taka(it.quantity * it.price)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm">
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
              <dt className="font-medium">Total, cash on delivery</dt>
              <dd className="text-right font-medium">{taka(o.total)}</dd>
            </dl>
          </div>

          {move.error && (
            <p role="alert" className={alertBox}>
              {move.error instanceof ApiError ? move.error.message : "Can't reach the server. Try again."}
            </p>
          )}

          {next[o.status] && (
            <div className="flex flex-wrap gap-3">
              {next[o.status]!.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={move.isPending}
                  onClick={() => (asks[s] ? setConfirming(s) : move.mutate(s))}
                  className={asks[s] ? dangerButton : primaryButton}
                >
                  {actionLabel[s]}
                </button>
              ))}
            </div>
          )}
          {confirming && asks[confirming] && (
            <ConfirmDialog
              title={asks[confirming].title(o.number)}
              action={asks[confirming].action}
              keep="Keep order"
              onConfirm={() => move.mutate(confirming)}
              onClose={() => setConfirming(null)}
            >
              Its items go back in stock, and it can&apos;t be changed after.
            </ConfirmDialog>
          )}
        </>
      )}

      <History o={o} />
    </>
  );
}

// When the order was placed, each status change and staff note, with a box to add one.
function History({ o }: { o: Order }) {
  const queryClient = useQueryClient();
  const note = useMutation({
    mutationFn: (text: string) => addOrderNote(o.id, text),
    onSuccess: (saved) => queryClient.setQueryData(orderQuery(o.id).queryKey, saved),
  });
  const when = (iso: string) => <span className="block text-xs text-muted-foreground">{dateTime(iso)}</span>;

  return (
    <div className="flex flex-col gap-4">
      <h3 className={sectionTitle}>History</h3>
      <ol className="flex flex-col gap-3 border-l-2 border-border pl-4 text-sm">
        <li>
          Placed on the shop
          {when(o.created_at)}
        </li>
        {o.events?.map((e) => (
          <li key={e.id}>
            {e.status ? (
              <>
                Marked <span className={statusBadge[e.status]}>{e.status}</span> by {e.by}
              </>
            ) : (
              <>
                <span className="font-medium">{e.by}:</span> <span className="whitespace-pre-line">{e.note}</span>
              </>
            )}
            {when(e.created_at)}
          </li>
        ))}
      </ol>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          note.mutate(String(new FormData(form).get("note")), { onSuccess: () => form.reset() });
        }}
        className="flex flex-col gap-2"
      >
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Add a note for the team</span>
          <textarea
            name="note"
            rows={2}
            required
            maxLength={1000}
            placeholder="Called: wants it on Friday"
            className={`${input} h-auto py-2`}
          />
        </label>
        {note.error && (
          <p role="alert" className={alertBox}>
            {note.error instanceof ApiError ? note.error.message : "Can't reach the server. Try again."}
          </p>
        )}
        <button type="submit" disabled={note.isPending} className={`${smallButton} self-start`}>
          {note.isPending ? "Adding…" : "Add note"}
        </button>
      </form>
    </div>
  );
}
