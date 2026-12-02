"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChoiceFilter, NoMatch, Th } from "@/components/column-filter";
import ConfirmDialog from "@/components/confirm-dialog";
import ImagePicker from "@/components/image-picker";
import LoadError from "@/components/load-error";
import Modal from "@/components/modal";
import { ApiError, bannersQuery, deleteBanner, saveBanner, type Banner } from "@/lib/api";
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
} from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";

const statuses = [
  ["All", ""],
  ["On shop", "active"],
  ["Hidden", "hidden"],
] as const;

// ?status filters the list from its column header (all of it is loaded, so here); ?id=new adds a
// banner; ?id=<id> edits one.
export default function BannersView() {
  const { params, set } = useUrlState();
  const id = params.get("id");
  const show = params.get("status") ?? "";
  const list = useQuery(bannersQuery);
  const editing = list.data?.find((b) => b.id === id);
  const all = list.data ?? [];
  const counts = { "": all.length, active: all.filter((b) => b.active).length, hidden: all.filter((b) => !b.active).length };
  const shown = all.filter((b) => !show || b.active === (show === "active"));

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={eyebrow}>Content</p>
          <h1 className={`${pageTitle} mt-2`}>Banners</h1>
          <p className="mt-2 text-sm">Slides on the shop&apos;s home page, in this order.</p>
        </div>
        <button type="button" onClick={() => set({ id: "new" })} className={primaryButton}>
          Add banner
        </button>
      </header>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : all.length === 0 ? (
        <p className="text-sm">No banners yet.</p>
      ) : (
        <div className={tableBox}>
          <table className={table}>
            <thead className="border-b border-border">
              <tr>
                <Th>Banner</Th>
                <Th>Link</Th>
                <Th>Position</Th>
                <Th filter={<ChoiceFilter column="Status" options={statuses} value={show} counts={counts} onChange={(v) => set({ status: v })} />}>
                  Status
                </Th>
                <th scope="col" className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && <NoMatch span={5} what="banners" onClear={() => set({ status: null })} />}
              {shown.map((b) => (
                <tr key={b.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
                  <td className={`${td} font-medium`}>
                    <span className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element -- already a small WebP, nothing to optimise */}
                      <img src={b.image} alt="" className="h-10 w-16 shrink-0 rounded-md border border-border object-cover" />
                      {b.title || "Untitled"}
                    </span>
                  </td>
                  <td data-label="Link" className={`${td} break-all text-muted-foreground`}>{b.link || "None"}</td>
                  <td data-label="Position" className={td}>{b.position}</td>
                  <td data-label="Status" className={td}>
                    <span className={`${badge} ${b.active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                      {b.active ? "On shop" : "Hidden"}
                    </span>
                  </td>
                  <td className={`${td} text-right`}>
                    <button type="button" onClick={() => set({ id: b.id })} className={smallButton}>
                      Edit<span className="sr-only"> {b.title || "untitled banner"}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(id === "new" || editing) && <BannerDialog key={id} banner={editing ?? null} onClose={() => set({ id: null })} />}
    </section>
  );
}

function BannerDialog({ banner, onClose }: { banner: Banner | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const title = banner ? `Edit ${banner.title || "banner"}` : "Add banner";
  const [image, setImage] = useState(banner?.image ? [banner.image] : []);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const done = () => {
    queryClient.invalidateQueries({ queryKey: bannersQuery.queryKey });
    onClose();
  };
  const save = useMutation({
    mutationFn: (f: FormData) =>
      saveBanner(
        {
          image: image[0] ?? "",
          title: String(f.get("title")),
          text: String(f.get("text")),
          link: String(f.get("link")),
          position: Number(f.get("position")),
          active: f.get("active") === "on",
        },
        banner?.id,
      ),
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: deleteBanner, onSuccess: done });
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
        <fieldset className="flex flex-col gap-3">
          <legend className={`${fieldLabel} mb-2`}>Image</legend>
          <p className="text-xs text-muted-foreground">A wide photo works best. Any format: it&apos;s saved as a WebP.</p>
          <ImagePicker label="Image" folder="banners" max={1} value={image} onChange={setImage} onBusy={setUploading} />
        </fieldset>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Title</span>
          <input name="title" defaultValue={banner?.title} maxLength={200} className={input} />
        </label>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Text</span>
          <textarea name="text" defaultValue={banner?.text} rows={2} maxLength={500} className={`${input} h-auto py-3`} />
        </label>
        <div className="grid gap-5 sm:grid-cols-[1fr_10rem]">
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Link</span>
            <input
              name="link"
              defaultValue={banner?.link}
              maxLength={500}
              placeholder="/the-signature-collection"
              className={input}
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Position</span>
            <input name="position" type="number" defaultValue={banner?.position ?? 0} required className={input} />
          </label>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="active" defaultChecked={banner?.active ?? true} className="size-4 accent-primary" />
          On the shop (shown on the home page)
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
          {banner && (
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => setConfirming(true)}
              className="ml-auto cursor-pointer text-sm text-red-600 underline-offset-4 hover:underline disabled:opacity-50"
            >
              Delete
            </button>
          )}
          {banner && confirming && (
            <ConfirmDialog
              title={`Delete ${banner.title || "this banner"}?`}
              action="Delete"
              onConfirm={() => remove.mutate(banner.id)}
              onClose={() => setConfirming(false)}
            />
          )}
        </div>
      </form>
    </Modal>
  );
}
