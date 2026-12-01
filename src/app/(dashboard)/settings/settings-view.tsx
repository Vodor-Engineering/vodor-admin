"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import LoadError from "@/components/load-error";
import { ApiError, saveSettings, settingsQuery, type ShippingZone, type StoreSettings } from "@/lib/api";
import { alertBox, eyebrow, fieldLabel, input, pageTitle, primaryButton, smallButton } from "@/lib/styles";

export default function SettingsView() {
  const settings = useQuery(settingsQuery);
  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-8">
      <header>
        <p className={eyebrow}>Store</p>
        <h1 className={`${pageTitle} mt-2`}>Settings</h1>
        <p className="mt-2 text-sm">The shop&apos;s contact details, delivery fees and whether it takes orders.</p>
      </header>
      {settings.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : settings.isError ? (
        <LoadError error={settings.error} retry={settings.refetch} />
      ) : (
        <SettingsForm settings={settings.data} />
      )}
    </section>
  );
}

// Each zone keeps one key for its life, so removing one leaves the others' inputs in place.
let nextKey = 0;
const keyed = (z: ShippingZone) => ({ ...z, key: nextKey++ });

function SettingsForm({ settings }: { settings: StoreSettings }) {
  const queryClient = useQueryClient();
  const [zones, setZones] = useState(() => settings.shipping_zones.map(keyed));
  const setZone = (key: number, change: Partial<ShippingZone>) =>
    setZones((all) => all.map((z) => (z.key === key ? { ...z, ...change } : z)));

  const save = useMutation({
    mutationFn: (f: FormData) =>
      saveSettings({
        store_name: String(f.get("store_name")),
        phone: String(f.get("phone")),
        email: String(f.get("email")),
        address: String(f.get("address")),
        checkout_open: f.get("checkout_open") === "on",
        shipping_zones: zones.map(({ name, fee }) => ({ name, fee })),
      }),
    onSuccess: (saved) => queryClient.setQueryData(settingsQuery.queryKey, saved),
  });
  const changed = () => save.isSuccess && save.reset(); // "Saved." only while nothing has changed since

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(new FormData(e.currentTarget));
      }}
      onChange={changed}
      className="flex flex-col gap-8 rounded-xl border bg-card shadow-sm p-6 md:p-8"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Store name</span>
          <input name="store_name" defaultValue={settings.store_name} maxLength={100} className={input} />
        </label>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Phone</span>
          <input name="phone" type="tel" defaultValue={settings.phone} maxLength={30} className={input} />
        </label>
        <label className="flex flex-col gap-2 sm:col-span-2">
          <span className={fieldLabel}>Email</span>
          <input name="email" type="email" defaultValue={settings.email} maxLength={200} className={input} />
        </label>
        <label className="flex flex-col gap-2 sm:col-span-2">
          <span className={fieldLabel}>Address</span>
          <textarea
            name="address"
            defaultValue={settings.address}
            rows={2}
            maxLength={500}
            className={`${input} h-auto py-3`}
          />
        </label>
      </div>

      <fieldset className="flex flex-col gap-4">
        <legend className={`${fieldLabel} mb-2`}>Shipping zones</legend>
        <p className="text-xs text-muted-foreground">The buyer picks one at checkout and pays its flat fee.</p>
        {zones.map((z, i) => (
          <fieldset key={z.key} className="grid grid-cols-[1fr_7rem] items-end gap-3 sm:grid-cols-[1fr_9rem_auto]">
            <legend className="sr-only">Zone {i + 1}</legend>
            <label className="flex flex-col gap-2">
              <span className={fieldLabel}>Zone name</span>
              <input
                value={z.name}
                onChange={(e) => setZone(z.key, { name: e.target.value })}
                required
                maxLength={100}
                placeholder="Inside Dhaka"
                className={input}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className={fieldLabel}>Fee (taka)</span>
              <input
                type="number"
                value={z.fee}
                onChange={(e) => setZone(z.key, { fee: e.target.valueAsNumber || 0 })}
                required
                min={0}
                max={100_000}
                className={input}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setZones(zones.filter((x) => x.key !== z.key));
                changed();
              }}
              className="col-span-2 cursor-pointer justify-self-start text-sm text-red-600 underline-offset-4 hover:underline sm:col-span-1 sm:h-9"
            >
              Remove<span className="sr-only"> zone {i + 1}</span>
            </button>
          </fieldset>
        ))}
        {zones.length < 50 && (
          <button
            type="button"
            onClick={() => {
              setZones([...zones, keyed({ name: "", fee: 0 })]);
              changed();
            }}
            className={`${smallButton} self-start`}
          >
            Add zone
          </button>
        )}
      </fieldset>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          name="checkout_open"
          defaultChecked={settings.checkout_open}
          className="mt-0.5 size-4 shrink-0 accent-primary"
        />
        <span>
          Checkout is open
          <span className="block text-xs text-muted-foreground">Off: the shop still shows products but takes no orders.</span>
        </span>
      </label>

      {save.error && (
        <p role="alert" className={alertBox}>
          {save.error instanceof ApiError ? save.error.message : "Can't reach the server. Try again."}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4 border-t border-border pt-6">
        <button type="submit" disabled={save.isPending} className={primaryButton}>
          {save.isPending ? "Saving…" : "Save"}
        </button>
        <p role="status" className="text-sm text-muted-foreground">
          {save.isSuccess ? "Saved." : ""}
        </p>
      </div>
    </form>
  );
}
