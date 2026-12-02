"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChoiceFilter, NoMatch, TextFilter, Th } from "@/components/column-filter";
import ConfirmDialog from "@/components/confirm-dialog";
import LoadError from "@/components/load-error";
import Modal from "@/components/modal";
import { ApiError, couponsQuery, deleteCoupon, saveCoupon, type Coupon } from "@/lib/api";
import { date, dayOf, dayStart, taka } from "@/lib/format";
import {
  alertBox,
  badge,
  eyebrow,
  fieldLabel,
  input,
  pageTitle,
  primaryButton,
  secondaryButton,
  smallButton,
  table,
  tableBox,
  td,
  th,
  toggle,
  toggleInput,
  toggleLabel,
} from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";

// A coupon ends at the start of the day after its last day.
const lastDay = (endsAt: string) => new Date(Date.parse(endsAt) - 1);

const discount = (c: Coupon) => (c.kind === "percent" ? `${c.value}% off` : `${taka(c.value)} off`);

const runs = (c: Coupon) => {
  const from = c.starts_at && date(c.starts_at);
  const to = c.ends_at && date(lastDay(c.ends_at));
  return from && to ? `${from} to ${to}` : from ? `From ${from}` : to ? `Until ${to}` : "Any time";
};

const status = (c: Coupon, now: number) =>
  !c.active
    ? { label: "Off", style: "bg-gray-100 text-gray-800" }
    : c.ends_at && now >= Date.parse(c.ends_at)
      ? { label: "Ended", style: "bg-gray-100 text-gray-800" }
      : c.max_uses !== null && c.used >= c.max_uses
        ? { label: "Used up", style: "bg-gray-100 text-gray-800" }
        : c.starts_at && now < Date.parse(c.starts_at)
          ? { label: "Scheduled", style: "bg-blue-100 text-blue-800" }
          : { label: "Active", style: "bg-green-100 text-green-800" };

const statuses = [
  ["All", ""],
  ["Active", "active"],
  ["Scheduled", "scheduled"],
  ["Used up", "used up"],
  ["Ended", "ended"],
  ["Off", "off"],
] as const;

// ?status and ?q filter the list from the column headers (all of it is loaded, so here, not in the API);
// ?id=new adds a coupon; ?id=<id> edits one.
export default function CouponsView() {
  const { params, set } = useUrlState();
  const id = params.get("id");
  const show = params.get("status") ?? "";
  const q = params.get("q") ?? "";
  const list = useQuery(couponsQuery);
  const editing = list.data?.find((c) => c.id === id);
  const [now] = useState(Date.now); // status as of opening the page
  // Counts follow the search, like the orders page's.
  const found = (list.data ?? []).filter((c) => c.code.toLowerCase().includes(q.toLowerCase())).map((c) => ({ c, s: status(c, now) }));
  const counts: Record<string, number> = { "": found.length };
  for (const { s } of found) counts[s.label.toLowerCase()] = (counts[s.label.toLowerCase()] ?? 0) + 1;
  const shown = found.filter(({ s }) => !show || s.label.toLowerCase() === show);

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={eyebrow}>Marketing</p>
          <h1 className={`${pageTitle} mt-2`}>Coupons</h1>
          <p className="mt-2 text-sm">Discount codes buyers type at checkout, newest first.</p>
        </div>
        <button type="button" onClick={() => set({ id: "new" })} className={primaryButton}>
          Add coupon
        </button>
      </header>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : list.data.length === 0 ? (
        <p className="text-sm">No coupons yet.</p>
      ) : (
        <div className={tableBox}>
          <table className={table}>
            <thead className="border-b border-border">
              <tr>
                <Th filter={<TextFilter column="Code" label="Code" value={q} onChange={(v) => set({ q: v })} />}>Code</Th>
                <Th>Discount</Th>
                <Th>Runs</Th>
                <Th>Uses</Th>
                <Th
                  filter={<ChoiceFilter column="Status" options={statuses} value={show} counts={counts} onChange={(v) => set({ status: v })} />}
                >
                  Status
                </Th>
                <th scope="col" className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && <NoMatch span={6} what="coupons" onClear={() => set({ status: null, q: null })} />}
              {shown.map(({ c, s }) => {
                return (
                  <tr key={c.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
                    <td className={`${td} font-mono font-medium`}>{c.code}</td>
                    <td data-label="Discount" className={td}>{discount(c)}</td>
                    <td data-label="Runs" className={td}>{runs(c)}</td>
                    <td data-label="Uses" className={`${td} whitespace-nowrap`}>
                      {c.max_uses === null ? `${c.used} (no limit)` : `${c.used} of ${c.max_uses}`}
                    </td>
                    <td data-label="Status" className={td}>
                      <span className={`${badge} ${s.style}`}>{s.label}</span>
                    </td>
                    <td className={`${td} text-right`}>
                      <button type="button" onClick={() => set({ id: c.id })} className={smallButton}>
                        Edit<span className="sr-only"> {c.code}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(id === "new" || editing) && <CouponDialog key={id} coupon={editing ?? null} onClose={() => set({ id: null })} />}
    </section>
  );
}

function CouponDialog({ coupon, onClose }: { coupon: Coupon | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const title = coupon ? `Edit ${coupon.code}` : "Add coupon";
  const [kind, setKind] = useState(coupon?.kind ?? "percent");
  const [confirming, setConfirming] = useState(false);

  const done = () => {
    queryClient.invalidateQueries({ queryKey: couponsQuery.queryKey });
    onClose();
  };
  const save = useMutation({
    mutationFn: (f: FormData) => {
      const first = String(f.get("first_day"));
      const last = String(f.get("last_day"));
      const maxUses = String(f.get("max_uses"));
      return saveCoupon(
        {
          code: String(f.get("code")),
          kind,
          value: Number(f.get("value")),
          starts_at: first ? dayStart(first).toISOString() : null,
          ends_at: last ? dayStart(last, 1).toISOString() : null, // through the whole last day
          max_uses: maxUses ? Number(maxUses) : null,
          active: f.get("active") === "on",
        },
        coupon?.id,
      );
    },
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: deleteCoupon, onSuccess: done });
  const error = save.error ?? remove.error;

  return (
    <Modal label={title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
        className="flex flex-col gap-6 p-6 md:p-8"
      >
        <h2 className="text-lg leading-none font-semibold">{title}</h2>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Code</span>
          <input
            name="code"
            defaultValue={coupon?.code}
            required
            minLength={3}
            maxLength={30}
            pattern="[A-Za-z0-9_\-]+"
            title="Letters, numbers, dashes or underscores, like EID10"
            autoCapitalize="characters"
            className={`${input} uppercase`}
          />
        </label>

        <div className="grid gap-5 sm:grid-cols-2">
          <fieldset className="flex flex-col gap-3">
            <legend className={`${fieldLabel} mb-3`}>Discount</legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["percent", "Percent"],
                  ["fixed", "Taka"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className={toggleLabel}>
                  <input
                    type="radio"
                    name="kind"
                    value={k}
                    checked={kind === k}
                    onChange={() => setKind(k)}
                    className={toggleInput}
                  />
                  <span className={toggle}>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>{kind === "percent" ? "Percent off" : "Taka off"}</span>
            <input
              name="value"
              type="number"
              defaultValue={coupon?.value}
              required
              min={1}
              max={kind === "percent" ? 100 : 10_000_000}
              className={input}
            />
          </label>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className={`${fieldLabel} mb-2`}>Dates</legend>
          <p className="text-xs text-muted-foreground">
            Optional. Dhaka time: the code works from the start of the first day to the end of the last.
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className={fieldLabel}>First day</span>
              <input
                name="first_day"
                type="date"
                defaultValue={coupon?.starts_at ? dayOf(coupon.starts_at) : ""}
                className={input}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className={fieldLabel}>Last day</span>
              <input
                name="last_day"
                type="date"
                defaultValue={coupon?.ends_at ? dayOf(lastDay(coupon.ends_at)) : ""}
                className={input}
              />
            </label>
          </div>
        </fieldset>

        <label className="flex flex-col gap-2 sm:w-1/2 sm:pr-2.5">
          <span className={fieldLabel}>Max uses</span>
          <input
            name="max_uses"
            type="number"
            defaultValue={coupon?.max_uses ?? ""}
            min={1}
            placeholder="No limit"
            className={input}
          />
          <span className="text-xs text-muted-foreground">Every order that isn&apos;t cancelled or returned counts as a use.</span>
        </label>

        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="active" defaultChecked={coupon?.active ?? true} className="size-4 accent-primary" />
          On (buyers can use it)
        </label>

        {error && (
          <p role="alert" className={alertBox}>
            {error instanceof ApiError ? error.message : "Can't reach the server. Try again."}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
          <button type="submit" disabled={save.isPending} className={primaryButton}>
            {save.isPending ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className={secondaryButton}>
            Cancel
          </button>
          {coupon && (
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => setConfirming(true)}
              className="ml-auto cursor-pointer text-sm text-red-600 underline-offset-4 hover:underline disabled:opacity-50"
            >
              Delete
            </button>
          )}
          {coupon && confirming && (
            <ConfirmDialog
              title={`Delete ${coupon.code}?`}
              action="Delete"
              onConfirm={() => remove.mutate(coupon.id)}
              onClose={() => setConfirming(false)}
            >
              Buyers can&apos;t use it any more; past orders keep their discount.
            </ConfirmDialog>
          )}
        </div>
      </form>
    </Modal>
  );
}
