"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import LoadError from "@/components/load-error";
import Modal from "@/components/modal";
import Pager from "@/components/pager";
import { ApiError, customerQuery, meQuery, saveCustomer, type Customer } from "@/lib/api";
import { dateTime, taka } from "@/lib/format";
import { alertBox, fieldLabel, input, primaryButton, secondaryButton, sectionTitle, statusBadge } from "@/lib/styles";

export default function CustomerDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const res = useQuery(customerQuery(id, page));
  const { data: me } = useQuery(meQuery);
  const c = res.data?.customer;

  return (
    <Modal label={c?.name ?? "Customer"} onClose={onClose}>
      <div className="flex flex-col gap-8 p-6 md:p-8">
        {res.data && c ? (
          <>
            <CustomerForm c={c} />
            <div>
              <h3 className={sectionTitle}>Orders ({res.data.meta.total})</h3>
              {res.data.orders.length === 0 ? (
                <p className="mt-3 text-sm">No orders.</p>
              ) : (
                <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
                  {res.data.orders.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                      {me?.sections.includes("orders") ? (
                        <Link href={`/orders?id=${o.id}`} className="font-medium underline underline-offset-4">
                          #{o.number}
                        </Link>
                      ) : (
                        <span className="font-medium">#{o.number}</span>
                      )}
                      <span className="text-muted-foreground">{dateTime(o.created_at)}</span>
                      <span className={statusBadge[o.status]}>{o.status}</span>
                      <span className="ml-auto whitespace-nowrap">{taka(o.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3">
                <Pager meta={res.data.meta} onPage={setPage} />
              </div>
            </div>
          </>
        ) : res.isError ? (
          <LoadError error={res.error} retry={res.refetch} />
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

// The customer's latest details. Their past orders keep the details they were placed with.
function CustomerForm({ c }: { c: Customer }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: (f: FormData) =>
      saveCustomer(c.id, {
        name: String(f.get("name")),
        phone: String(f.get("phone")),
        address: String(f.get("address")),
      }),
    onSuccess: () => {
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });

  return (
    <form
      aria-label={`Edit ${c.name}`}
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        save.mutate(new FormData(e.currentTarget));
      }}
      className="flex flex-col gap-5"
    >
      <h2 className="text-lg leading-none font-semibold">{c.name}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Name</span>
          <input name="name" defaultValue={c.name} required maxLength={100} className={input} />
        </label>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Phone</span>
          <input name="phone" type="tel" defaultValue={c.phone} required className={input} />
        </label>
      </div>
      <label className="flex flex-col gap-2">
        <span className={fieldLabel}>Address</span>
        <textarea name="address" defaultValue={c.address} rows={2} maxLength={500} className={`${input} h-auto py-3`} />
      </label>
      {save.error && (
        <p role="alert" className={alertBox}>
          {save.error instanceof ApiError ? save.error.message : "Can't reach the server. Try again."}
        </p>
      )}
      <div className="flex items-center gap-4">
        <button type="submit" disabled={save.isPending} className={primaryButton}>
          {save.isPending ? "Saving…" : "Save"}
        </button>
        {saved && <p role="status" className="text-sm text-muted-foreground">Saved.</p>}
      </div>
    </form>
  );
}
