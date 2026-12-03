"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import ConfirmDialog from "@/components/confirm-dialog";
import ImagePicker from "@/components/image-picker";
import LoadError from "@/components/load-error";
import Modal from "@/components/modal";
import RichText from "@/components/rich-text";
import {
  ApiError,
  categoriesQuery,
  deleteProduct,
  productQuery,
  saveProduct,
  type Product,
  type ProductOption,
} from "@/lib/api";
import { attrsLabel, slugify } from "@/lib/format";
import { alertBox, fieldLabel, input, primaryButton, secondaryButton, smallButton } from "@/lib/styles";

// id is "new" to add a product; copyOf, with it, starts from that product.
export default function ProductDialog({
  id,
  copyOf,
  onClose,
  onDuplicate,
}: {
  id: string;
  copyOf: string | null;
  onClose: () => void;
  onDuplicate: (id: string) => void;
}) {
  const isNew = id === "new";
  const from = isNew ? copyOf : id;
  const res = useQuery({ ...productQuery(from ?? ""), enabled: !!from });
  const title = isNew ? "Add product" : `Edit ${res.data?.title ?? "product"}`;

  return (
    <Modal label={title} onClose={onClose}>
      {!from || res.data ? (
        <ProductForm
          key={res.data?.id}
          product={isNew ? null : res.data!}
          copy={isNew ? res.data : undefined}
          title={title}
          onDone={onClose}
          onDuplicate={onDuplicate}
        />
      ) : (
        <div className="p-6 md:p-8">
          {res.isError ? <LoadError error={res.error} retry={res.refetch} /> : <p className="text-sm text-muted-foreground">Loading…</p>}
        </div>
      )}
    </Modal>
  );
}

// Variants are matched by their option values, whatever order the keys come in.
const attrsKey = (a: Record<string, string>) => JSON.stringify(Object.keys(a).sort().map((k) => [k, a[k]]));

// Every combination of the options' values: Size S, M × Color Red gives 2 variants.
// No options gives one variant with no values.
const combinations = (options: ProductOption[]) =>
  options.reduce<Record<string, string>[]>(
    (all, o) => all.flatMap((a) => o.values.map((v) => ({ ...a, [o.name]: v }))),
    [{}],
  );

type FormProps = {
  product: Product | null; // null: a new product
  copy?: Product; // a new product starts as a copy of this one: a draft, stock 0
  title: string;
  onDone: () => void;
  onDuplicate: (id: string) => void;
};

function ProductForm({ product: p, copy, title, onDone, onDuplicate }: FormProps) {
  const queryClient = useQueryClient();
  const categories = useQuery(categoriesQuery);
  const from = p ?? copy;
  const startTitle = copy ? `${copy.title} (copy)` : p?.title;
  // A new product's slug follows its title until staff type their own.
  const [slug, setSlug] = useState(p?.slug ?? slugify(startTitle ?? ""));
  const [slugTyped, setSlugTyped] = useState(!!p);
  const [categoryId, setCategoryId] = useState(from?.category_id ?? "");
  const [description, setDescription] = useState(from?.description ?? "");
  const [images, setImages] = useState(from?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // Values as typed, comma-separated.
  const [options, setOptions] = useState(() => (from?.options ?? []).map((o) => ({ name: o.name, values: o.values.join(", ") })));
  // Only the stock counts staff changed. The rest are sent as null, which keeps the
  // saved count, so a sale made while this form was open isn't undone.
  const [edited, setEdited] = useState<Record<string, string>>({});

  const parsed: ProductOption[] = options.map((o) => ({
    name: o.name.trim(),
    values: [...new Set(o.values.split(",").map((v) => v.trim()).filter(Boolean))],
  }));
  const variants = combinations(parsed.filter((o) => o.name && o.values.length));
  const saved = new Map((p?.variants ?? []).map((v) => [attrsKey(v.attrs), v.stock]));

  const done = () => {
    for (const key of ["products", "stock", "dashboard"]) queryClient.invalidateQueries({ queryKey: [key] });
    onDone();
  };
  const save = useMutation({
    mutationFn: (f: FormData) =>
      saveProduct(
        {
          category_id: categoryId || null,
          title: String(f.get("title")),
          slug,
          description,
          price: Number(f.get("price")),
          options: parsed,
          images,
          active: f.get("active") === "on",
          featured: f.get("featured") === "on",
          variants: variants.map((attrs) => {
            const k = attrsKey(attrs);
            return { attrs, stock: k in edited ? Number(edited[k]) : null };
          }),
        },
        p?.id,
      ),
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: deleteProduct, onSuccess: done });
  const error = save.error ?? remove.error;
  const setOption = (i: number, change: Partial<(typeof options)[number]>) =>
    setOptions(options.map((o, j) => (j === i ? { ...o, ...change } : o)));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(new FormData(e.currentTarget));
      }}
      className="flex flex-col gap-6 p-6 md:p-8"
    >
      <h2 className="text-lg leading-none font-semibold">{title}</h2>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Title</span>
          <input
            name="title"
            defaultValue={startTitle}
            required
            maxLength={200}
            onChange={(e) => {
              if (!slugTyped) setSlug(slugify(e.target.value));
            }}
            className={input}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Slug</span>
          <input
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugTyped(true);
            }}
            required
            maxLength={100}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="Lowercase letters, numbers and dashes, like linen-shirt"
            className={input}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Category</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={input}>
            <option value="">No category</option>
            {(categories.data ?? (from?.category ? [from.category] : [])).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Price (taka)</span>
          <input name="price" type="number" min={1} max={10_000_000} defaultValue={from?.price} required className={input} />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <span className={fieldLabel}>Description</span>
        <RichText label="Description" value={description} onChange={setDescription} />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className={`${fieldLabel} mb-2`}>Photos</legend>
        <p className="text-xs text-muted-foreground">
          The first is the cover; the arrows change the order. Any photo format works: each is saved as a WebP, with the shop&apos;s watermark if it&apos;s on.
        </p>
        <ImagePicker label="Photo" folder="products" max={20} value={images} onChange={setImages} onBusy={setUploading} />
      </fieldset>

      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-3">
          {/* new products start as drafts, so they can be finished before buyers see them */}
          <input type="checkbox" name="active" defaultChecked={p?.active ?? false} className="size-4 accent-primary" />
          On the shop (buyers can see and order it)
        </label>
        <label className="flex items-center gap-3">
          <input type="checkbox" name="featured" defaultChecked={p?.featured} className="size-4 accent-primary" />
          Featured on the home page
        </label>
      </div>

      <fieldset className="flex flex-col gap-4">
        <legend className={`${fieldLabel} mb-2`}>Options</legend>
        <p className="text-xs text-muted-foreground">Choices the buyer makes, like Size or Color. Up to 3.</p>
        {options.map((o, i) => (
          <div key={i} className="grid items-end gap-3 sm:grid-cols-[10rem_1fr_auto]">
            <label className="flex flex-col gap-2">
              <span className={fieldLabel}>
                <span className="sr-only">Option {i + 1} </span>Name
              </span>
              <input value={o.name} onChange={(e) => setOption(i, { name: e.target.value })} required maxLength={50} placeholder="Size" className={input} />
            </label>
            <label className="flex flex-col gap-2">
              <span className={fieldLabel}>
                <span className="sr-only">Option {i + 1} </span>Values, comma-separated
              </span>
              <input value={o.values} onChange={(e) => setOption(i, { values: e.target.value })} required placeholder="S, M, L" className={input} />
            </label>
            <button
              type="button"
              onClick={() => setOptions(options.filter((_, j) => j !== i))}
              className="h-9 cursor-pointer text-sm text-red-600 underline-offset-4 hover:underline"
            >
              Remove<span className="sr-only"> option {i + 1}</span>
            </button>
          </div>
        ))}
        {options.length < 3 && (
          <button type="button" onClick={() => setOptions([...options, { name: "", values: "" }])} className={`${smallButton} self-start`}>
            Add option
          </button>
        )}
      </fieldset>

      <div className="flex flex-col gap-3">
        <h3 className={fieldLabel}>Stock</h3>
        <p className="-mt-1 text-xs text-muted-foreground">
          New variants start at 0. Renaming an option or a value makes new variants, so recount those.
        </p>
        <ul className="divide-y divide-border border-y border-border">
          {variants.map((attrs) => {
            const k = attrsKey(attrs);
            const label = attrsLabel(attrs) || "One size";
            return (
              <li key={k} className="flex items-center justify-between gap-4 py-2 text-sm">
                <span>
                  {label}
                  {p && !saved.has(k) && <span className="ml-2 text-xs text-muted-foreground">new</span>}
                </span>
                <input
                  type="number"
                  min={0}
                  max={1_000_000}
                  required
                  value={edited[k] ?? saved.get(k) ?? 0}
                  onChange={(e) => setEdited({ ...edited, [k]: e.target.value })}
                  aria-label={`Stock of ${label}`}
                  className={`${input} h-9 max-w-24`}
                />
              </li>
            );
          })}
        </ul>
      </div>

      {error && (
        <p role="alert" className={alertBox}>
          {error instanceof ApiError ? error.message : "Can't reach the server. Try again."}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
        <button type="submit" disabled={save.isPending || uploading} className={primaryButton}>
          {save.isPending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className={secondaryButton}>
          Cancel
        </button>
        {p && (
          <button type="button" onClick={() => onDuplicate(p.id)} className={secondaryButton}>
            Duplicate
          </button>
        )}
        {p && (
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => setConfirming(true)}
            className="ml-auto cursor-pointer text-sm text-red-600 underline-offset-4 hover:underline disabled:opacity-50"
          >
            Delete
          </button>
        )}
        {p && confirming && (
          <ConfirmDialog
            title={`Delete ${p.title}?`}
            action="Delete"
            onConfirm={() => remove.mutate(p.id)}
            onClose={() => setConfirming(false)}
          >
            It leaves the shop; past orders keep their copy.
          </ConfirmDialog>
        )}
      </div>
    </form>
  );
}
