"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, editOrder, orderQuery, siteQuery, type Order, type OrderEditInput } from "@/lib/api";
import { attrsLabel } from "@/lib/format";
import { alertBox, fieldLabel, input, primaryButton, secondaryButton, sectionTitle, smallButton } from "@/lib/styles";

// Changes a pending or processing order: the delivery details, and each line's option and
// quantity. The API moves the stock and works out the totals again.
export default function OrderEdit({ o, onDone }: { o: Order; onDone: () => void }) {
  const queryClient = useQueryClient();
  const zones = (useQuery(siteQuery).data?.shipping_zones ?? []).map((z) => z.name);
  const [lines, setLines] = useState(() =>
    (o.items ?? []).map((it) => ({ item: it, variant_id: it.variant_id, quantity: it.quantity })),
  );
  const change = (i: number, to: Partial<(typeof lines)[number]>) =>
    setLines(lines.map((l, j) => (j === i ? { ...l, ...to } : l)));
  const save = useMutation({
    mutationFn: (input: OrderEditInput) => editOrder(o.id, input),
    onSuccess: (saved) => {
      queryClient.setQueryData(orderQuery(o.id).queryKey, saved);
      for (const key of [["orders"], ["customers"], ["dashboard"]]) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      onDone();
    },
  });

  const text = (name: string, label: string, value: string) => (
    <label className="flex flex-col gap-2">
      <span className={fieldLabel}>{label}</span>
      <input name={name} defaultValue={value} required className={input} />
    </label>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const field = (k: string) => String(f.get(k) ?? "");
        save.mutate({
          name: field("name"),
          phone: field("phone"),
          address: field("address"),
          zone: field("zone"),
          note: field("note"),
          items: lines.map(({ variant_id, quantity }) => ({ variant_id, quantity })),
        });
      }}
      className="flex flex-col gap-6 text-sm"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {text("name", "Name", o.name)}
        {text("phone", "Phone", o.phone)}
        <label className="flex flex-col gap-2 sm:col-span-2">
          <span className={fieldLabel}>Address</span>
          <textarea name="address" defaultValue={o.address} required rows={2} className={`${input} h-auto py-2`} />
        </label>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Delivery area</span>
          <select name="zone" defaultValue={o.zone} className={input}>
            {(zones.includes(o.zone) ? zones : [o.zone, ...zones]).map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 sm:col-span-2">
          <span className={fieldLabel}>Buyer&apos;s note</span>
          <textarea name="note" defaultValue={o.note} rows={2} maxLength={500} className={`${input} h-auto py-2`} />
        </label>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className={sectionTitle}>Items</h3>
        {lines.map((l, i) => {
          const variants = l.item.variants ?? [];
          const gone = !variants.some((v) => v.id === l.item.variant_id); // deleted from the catalog since
          return (
            <div
              key={l.item.id}
              role="group"
              aria-label={l.item.title}
              className="flex flex-wrap items-end gap-3 border-b border-border pb-3"
            >
              <p className="w-full font-medium">{l.item.title}</p>
              <label className="flex flex-col gap-2">
                <span className={fieldLabel}>Option</span>
                <select
                  value={l.variant_id}
                  onChange={(e) => change(i, { variant_id: e.target.value })}
                  className={`${input} w-auto!`}
                >
                  {gone && <option value={l.item.variant_id}>{attrsLabel(l.item.attrs) || "Standard"} (no longer sold)</option>}
                  {variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {attrsLabel(v.attrs) || "Standard"} ({v.stock} in stock)
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-2">
                <span className={fieldLabel}>Quantity</span>
                <input
                  type="number"
                  required
                  min={1}
                  max={999}
                  value={l.quantity || ""}
                  onChange={(e) => change(i, { quantity: Number(e.target.value) })}
                  className={`${input} w-20!`}
                />
              </label>
              <button
                type="button"
                disabled={lines.length === 1}
                onClick={() => setLines(lines.filter((_, j) => j !== i))}
                className={smallButton}
              >
                Remove<span className="sr-only"> {l.item.title}</span>
              </button>
            </div>
          );
        })}
        <p className="text-xs text-muted-foreground">
          Stock, the coupon and the totals are worked out again when you save. To drop every item, cancel the order.
        </p>
      </div>

      {save.error && (
        <p role="alert" className={alertBox}>
          {save.error instanceof ApiError ? save.error.message : "Can't reach the server. Try again."}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={save.isPending} className={primaryButton}>
          {save.isPending ? "Saving…" : "Save changes"}
        </button>
        <button type="button" onClick={onDone} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}
