"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Modal from "@/components/modal";
import { ApiError, categoriesQuery, saveProduct, uploadImage } from "@/lib/api";
import { slugify } from "@/lib/format";
import { alertBox, fieldLabel, input, primaryButton, secondaryButton } from "@/lib/styles";
import { currentMark, toWebp } from "@/lib/webp";

// Many products at once, one per photo: staff choose the photos, then type each one's name, price
// and stock. Category, sizes and "on the shop" are shared by the batch; a description and more
// photos go in later with Edit.
type Row = { image: string; title: string; price: string; stock: string; error?: string };

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Can't reach the server. Try again.");

export default function BulkAddDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const categories = useQuery(categoriesQuery);
  const [rows, setRows] = useState<Row[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [sizes, setSizes] = useState("");
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState<"" | "uploading" | "adding">("");
  const [error, setError] = useState("");
  const values = [...new Set(sizes.split(",").map((v) => v.trim()).filter(Boolean))];

  const upload = async (files: File[]) => {
    setError("");
    setBusy("uploading");
    try {
      const mark = await currentMark(queryClient);
      for (const file of files) {
        const webp = await toWebp(file, mark).catch(() => null);
        if (!webp) {
          setError(`Can't read ${file.name}. Choose photos, like JPG or PNG.`);
          continue;
        }
        const image = await uploadImage("products", webp);
        setRows((all) => [...all, { image, title: "", price: "", stock: "" }]);
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy("");
    }
  };

  // One at a time, so a bad row stays with its error and the rest still go in.
  const addAll = async () => {
    setBusy("adding");
    const left: Row[] = [];
    for (const r of rows) {
      const save = (slug: string) =>
        saveProduct({
          category_id: categoryId || null,
          title: r.title,
          slug,
          description: "",
          price: Number(r.price),
          options: values.length ? [{ name: "Size", values }] : [],
          images: [r.image],
          active,
          featured: false,
          variants: (values.length ? values.map((v) => ({ Size: v })) : [{}]).map((attrs) => ({ attrs, stock: Number(r.stock) })),
        });
      // A Bangla name has no slug letters and two tees can share a name, so a taken slug gets a random tail.
      const slug = slugify(r.title.slice(0, 80)) || "product";
      try {
        await save(slug).catch((e) => {
          if (e instanceof ApiError && e.status === 409) return save(`${slug}-${crypto.randomUUID().slice(0, 6)}`);
          throw e;
        });
      } catch (e) {
        left.push({ ...r, error: message(e) });
      }
    }
    for (const key of ["products", "stock", "dashboard"]) queryClient.invalidateQueries({ queryKey: [key] });
    setBusy("");
    if (left.length) setRows(left);
    else onClose();
  };

  return (
    <Modal label="Add products from photos" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          addAll();
        }}
        className="flex flex-col gap-6 p-6 md:p-8"
      >
        <div className="flex flex-col gap-2">
          <h2 className="text-lg leading-none font-semibold">Add products from photos</h2>
          <p className="text-sm text-muted-foreground">One photo makes one product, with the shop&apos;s watermark if it&apos;s on. Add a description or more photos later with Edit.</p>
        </div>

        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!busy) upload([...e.dataTransfer.files]);
          }}
          className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-border px-4 py-8 text-center text-sm hover:bg-muted/50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring ${busy ? "opacity-50" : ""}`}
        >
          <span className="font-medium" aria-live="polite">
            {busy === "uploading" ? "Uploading…" : "Choose photos"}
          </span>
          <span className="text-muted-foreground">or drop them here</span>
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={!!busy}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (files.length) upload(files);
            }}
            className="sr-only"
          />
        </label>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Category for all</span>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={input}>
              <option value="">No category</option>
              {(categories.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Sizes for all, comma-separated</span>
            <input value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="S, M, L, XL" className={input} />
            <span className="text-xs text-muted-foreground">Leave empty if there are no sizes.</span>
          </label>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-primary" />
          Put them on the shop now (buyers can see and order them)
        </label>

        {rows.length > 0 && (
          <ul className="flex flex-col divide-y divide-border border-t border-border">
            {rows.map((r, i) => {
              const change = (c: Partial<Row>) => setRows((all) => all.map((x, j) => (j === i ? { ...x, ...c, error: undefined } : x)));
              const n = <span className="sr-only">Product {i + 1} </span>;
              return (
                <li key={r.image} className="flex gap-4 py-4">
                  {/* eslint-disable-next-line @next/next/no-img-element -- already a small WebP, nothing to optimise */}
                  <img src={r.image} alt={`Photo ${i + 1}`} className="size-16 shrink-0 rounded-md border border-border object-cover sm:size-20" />
                  <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_7rem_7rem]">
                    <label className="flex flex-col gap-2">
                      <span className={fieldLabel}>{n}Name</span>
                      <input value={r.title} onChange={(e) => change({ title: e.target.value })} required maxLength={200} className={input} />
                    </label>
                    <label className="flex flex-col gap-2">
                      <span className={fieldLabel}>{n}Price (taka)</span>
                      <input
                        type="number"
                        min={1}
                        max={10_000_000}
                        value={r.price}
                        onChange={(e) => change({ price: e.target.value })}
                        required
                        className={input}
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      <span className={fieldLabel}>
                        {n}
                        {values.length ? "Stock per size" : "Stock"}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={1_000_000}
                        value={r.stock}
                        onChange={(e) => change({ stock: e.target.value })}
                        required
                        className={input}
                      />
                    </label>
                    {r.error && (
                      <p role="alert" className="text-xs text-red-600 sm:col-span-3">
                        {r.error}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setRows((all) => all.filter((_, j) => j !== i))}
                      className="cursor-pointer justify-self-start text-sm text-red-600 underline-offset-4 hover:underline sm:col-span-3"
                    >
                      Remove<span className="sr-only"> product {i + 1}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {error && (
          <p role="alert" className={alertBox}>
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
          <button type="submit" disabled={!rows.length || !!busy} className={primaryButton}>
            {busy === "adding" ? "Adding…" : rows.length ? `Add ${rows.length} product${rows.length === 1 ? "" : "s"}` : "Add products"}
          </button>
          <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className={secondaryButton}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
