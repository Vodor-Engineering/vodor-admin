"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { NoMatch, TextFilter, Th } from "@/components/column-filter";
import ConfirmDialog from "@/components/confirm-dialog";
import ImagePicker from "@/components/image-picker";
import LoadError from "@/components/load-error";
import Modal from "@/components/modal";
import { ApiError, categoriesQuery, deleteCategory, saveCategory, type Category } from "@/lib/api";
import { slugify } from "@/lib/format";
import {
  alertBox,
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
} from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";

// ?q filters the list from its column header (all of it is loaded, so here); ?id=new adds a category; ?id=<id> edits one.
export default function CategoriesView() {
  const { params, set } = useUrlState();
  const id = params.get("id");
  const q = params.get("q") ?? "";
  const list = useQuery(categoriesQuery);
  const editing = list.data?.find((c) => c.id === id);
  const shown = (list.data ?? []).filter((c) => `${c.name} ${c.slug}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={eyebrow}>Catalog</p>
          <h1 className={`${pageTitle} mt-2`}>Categories</h1>
          <p className="mt-2 text-sm">How the shop groups its products, in this order.</p>
        </div>
        <button type="button" onClick={() => set({ id: "new" })} className={primaryButton}>
          Add category
        </button>
      </header>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : list.data.length === 0 ? (
        <p className="text-sm">No categories yet.</p>
      ) : (
        <div className={tableBox}>
          <table className={table}>
            <thead className="border-b border-border">
              <tr>
                <Th filter={<TextFilter column="Name" label="Name or slug" value={q} onChange={(v) => set({ q: v })} />}>Name</Th>
                <Th>Slug</Th>
                <Th>Position</Th>
                <th scope="col" className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && <NoMatch span={4} what="categories" onClear={() => set({ q: null })} />}
              {shown.map((c) => (
                <tr key={c.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
                  <td className={`${td} font-medium`}>{c.name}</td>
                  <td data-label="Slug" className={`${td} text-muted-foreground`}>{c.slug}</td>
                  <td data-label="Position" className={td}>{c.position}</td>
                  <td className={`${td} text-right`}>
                    <button type="button" onClick={() => set({ id: c.id })} className={smallButton}>
                      Edit<span className="sr-only"> {c.name}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(id === "new" || editing) && (
        <CategoryDialog key={id} category={editing ?? null} onClose={() => set({ id: null })} />
      )}
    </section>
  );
}

function CategoryDialog({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const title = category ? `Edit ${category.name}` : "Add category";
  // A new category's slug follows its name until staff type their own.
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [slugTyped, setSlugTyped] = useState(!!category);
  const [image, setImage] = useState(category?.image ? [category.image] : []);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const done = () => {
    queryClient.invalidateQueries({ queryKey: categoriesQuery.queryKey });
    queryClient.invalidateQueries({ queryKey: ["products"] }); // they show their category
    onClose();
  };
  const save = useMutation({
    mutationFn: (f: FormData) =>
      saveCategory(
        {
          name: String(f.get("name")),
          slug,
          description: String(f.get("description")),
          image: image[0] ?? "",
          position: Number(f.get("position")),
        },
        category?.id,
      ),
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: deleteCategory, onSuccess: done });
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
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Name</span>
            <input
              name="name"
              defaultValue={category?.name}
              required
              maxLength={100}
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
              title="Lowercase letters, numbers and dashes, like linen-shirts"
              className={input}
            />
          </label>
        </div>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Description</span>
          <textarea
            name="description"
            defaultValue={category?.description}
            rows={3}
            maxLength={1000}
            className={`${input} h-auto py-3`}
          />
        </label>
        <fieldset className="flex flex-col gap-3">
          <legend className={`${fieldLabel} mb-2`}>Image</legend>
          <ImagePicker label="Image" folder="categories" max={1} value={image} onChange={setImage} onBusy={setUploading} />
        </fieldset>
        <label className="flex max-w-40 flex-col gap-2">
          <span className={fieldLabel}>Position</span>
          <input name="position" type="number" defaultValue={category?.position ?? 0} required className={input} />
        </label>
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
          {category && (
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => setConfirming(true)}
              className="ml-auto cursor-pointer text-sm text-red-600 underline-offset-4 hover:underline disabled:opacity-50"
            >
              Delete
            </button>
          )}
          {category && confirming && (
            <ConfirmDialog
              title={`Delete ${category.name}?`}
              action="Delete"
              onConfirm={() => remove.mutate(category.id)}
              onClose={() => setConfirming(false)}
            >
              Its products stay, without a category.
            </ConfirmDialog>
          )}
        </div>
      </form>
    </Modal>
  );
}
