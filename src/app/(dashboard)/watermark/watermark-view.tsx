"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import ImagePicker from "@/components/image-picker";
import LoadError from "@/components/load-error";
import { ApiError, saveSettings, settingsQuery, type StoreSettings, type Watermark } from "@/lib/api";
import { alertBox, eyebrow, fieldLabel, pageTitle, primaryButton, toggle, toggleInput, toggleLabel } from "@/lib/styles";
import { loadLogo, stamp } from "@/lib/webp";

export default function WatermarkView() {
  const settings = useQuery(settingsQuery);
  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-8">
      <header>
        <p className={eyebrow}>Store</p>
        <h1 className={`${pageTitle} mt-2`}>Watermark</h1>
        <p className="mt-2 text-sm">The logo stamped on new product photos. Photos already uploaded stay as they are.</p>
      </header>
      {settings.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : settings.isError ? (
        <LoadError error={settings.error} retry={settings.refetch} />
      ) : (
        <WatermarkForm settings={settings.data} />
      )}
    </section>
  );
}

const positions = [
  ["top-left", "Top left"],
  ["top-right", "Top right"],
  ["center", "Center"],
  ["bottom-left", "Bottom left"],
  ["bottom-right", "Bottom right"],
] as const;

function WatermarkForm({ settings }: { settings: StoreSettings }) {
  const queryClient = useQueryClient();
  const [mark, setMark] = useState(settings.watermark);
  const [logos, setLogos] = useState(mark.logo ? [mark.logo] : []);
  const [uploading, setUploading] = useState(false);
  const watermark = { ...mark, logo: logos[0] ?? "" };

  const save = useMutation({
    mutationFn: () => saveSettings({ ...settings, watermark }),
    onSuccess: (saved) => queryClient.setQueryData(settingsQuery.queryKey, saved),
  });
  const change = (c: Partial<Watermark>) => {
    setMark((m) => ({ ...m, ...c }));
    save.reset(); // "Saved." only while nothing has changed since
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="grid gap-8 rounded-xl border bg-card p-6 shadow-sm md:grid-cols-[1fr_14rem] md:p-8"
    >
      <div className="flex flex-col gap-8">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={mark.on}
            onChange={(e) => change({ on: e.target.checked })}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>
            Stamp the watermark on new product photos
            <span className="block text-xs text-muted-foreground">Banner and category photos never get it.</span>
          </span>
        </label>

        <fieldset className="flex flex-col gap-3">
          <legend className={`${fieldLabel} mb-2`}>Logo</legend>
          <p className="text-xs text-muted-foreground">
            None chosen: the Vodor logo. A logo with a see-through background, like a PNG, looks best.
          </p>
          <ImagePicker
            label="Logo"
            folder="watermarks"
            max={1}
            value={logos}
            onChange={(v) => {
              setLogos(v);
              save.reset();
            }}
            onBusy={setUploading}
          />
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className={`${fieldLabel} mb-2`}>Position</legend>
          <div className="flex flex-wrap gap-2">
            {positions.map(([value, label]) => (
              <label key={value} className={toggleLabel}>
                <input
                  type="radio"
                  name="position"
                  checked={mark.position === value}
                  onChange={() => change({ position: value })}
                  className={toggleInput}
                />
                <span className={toggle}>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Slider label="Size" hint="How wide the logo is, next to the photo." min={10} max={50} value={mark.size} set={(size) => change({ size })} />
        <Slider label="Visibility" hint="Lower is more faded." min={10} max={100} value={mark.opacity} set={(opacity) => change({ opacity })} />
      </div>

      <Preview watermark={watermark} />

      {save.error && (
        <p role="alert" className={`${alertBox} md:col-span-2`}>
          {save.error instanceof ApiError ? save.error.message : "Can't reach the server. Try again."}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4 border-t border-border pt-6 md:col-span-2">
        <button type="submit" disabled={save.isPending || uploading} className={primaryButton}>
          {save.isPending ? "Saving…" : "Save"}
        </button>
        <p role="status" className="text-sm text-muted-foreground">
          {save.isSuccess ? "Saved." : ""}
        </p>
      </div>
    </form>
  );
}

function Slider(p: { label: string; hint: string; min: number; max: number; value: number; set: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-2">
      <span className={`${fieldLabel} flex justify-between`}>
        {p.label}
        <span className="text-muted-foreground tabular-nums">{p.value}%</span>
      </span>
      <input
        type="range"
        min={p.min}
        max={p.max}
        value={p.value}
        onChange={(e) => p.set(e.target.valueAsNumber)}
        className="accent-primary"
      />
      <span className="text-xs text-muted-foreground">{p.hint}</span>
    </label>
  );
}

// A sample product photo with the watermark as it is on the form, cut to the 3:4 the shop shows.
function Preview({ watermark }: { watermark: Watermark }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<ImageBitmap>();
  const [logo, setLogo] = useState<ImageBitmap | null>(); // null: it didn't load
  useEffect(() => {
    loadLogo("/img/sample-photo.webp").then(setPhoto, () => {});
  }, []);
  useEffect(() => {
    let stale = false;
    loadLogo(watermark.logo).then(
      (l) => !stale && setLogo(l),
      () => !stale && setLogo(null),
    );
    return () => {
      stale = true;
    };
  }, [watermark.logo]);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !photo) return;
    ctx.canvas.width = photo.width;
    ctx.canvas.height = photo.height;
    ctx.drawImage(photo, 0, 0);
    if (watermark.on && logo) stamp(ctx, { ...watermark, image: logo });
  });

  return (
    <figure className="flex w-full max-w-60 flex-col gap-2 md:max-w-none">
      <canvas
        ref={canvas}
        role="img"
        aria-label="Preview: a sample product photo with the watermark"
        className="aspect-[3/4] w-full rounded-md border border-border bg-muted object-cover"
      />
      <figcaption className="text-xs text-muted-foreground">
        {logo === null ? "Can't load this logo. Choose another." : "Preview: how the shop shows a new photo."}
      </figcaption>
    </figure>
  );
}
