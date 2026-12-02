"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { NoMatch, TextFilter, Th } from "@/components/column-filter";
import ConfirmDialog from "@/components/confirm-dialog";
import LoadError from "@/components/load-error";
import Modal from "@/components/modal";
import RichText from "@/components/rich-text";
import { ApiError, deletePage, pagesQuery, savePage, type PageSection, type SitePage } from "@/lib/api";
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

// ?q filters the list from its column header (all of it is loaded, so here); ?id=new adds a page; ?id=<id> edits one.
export default function PagesView() {
  const { params, set } = useUrlState();
  const id = params.get("id");
  const q = params.get("q") ?? "";
  const list = useQuery(pagesQuery);
  const editing = list.data?.find((p) => p.id === id);
  const shown = (list.data ?? []).filter((p) => `${p.title} ${p.slug}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={eyebrow}>Content</p>
          <h1 className={`${pageTitle} mt-2`}>Pages</h1>
          <p className="mt-2 text-sm">The shop&apos;s text pages, like the policy and FAQ.</p>
        </div>
        <button type="button" onClick={() => set({ id: "new" })} className={primaryButton}>
          Add page
        </button>
      </header>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : list.data.length === 0 ? (
        <p className="text-sm">No pages yet.</p>
      ) : (
        <div className={tableBox}>
          <table className={table}>
            <thead className="border-b border-border">
              <tr>
                <Th filter={<TextFilter column="Page" label="Title or slug" value={q} onChange={(v) => set({ q: v })} />}>Page</Th>
                <Th>Slug</Th>
                <Th>Sections</Th>
                <th scope="col" className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && <NoMatch span={4} what="pages" onClear={() => set({ q: null })} />}
              {shown.map((p) => (
                <tr key={p.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
                  <td className={`${td} font-medium`}>{p.title}</td>
                  <td data-label="Slug" className={`${td} text-muted-foreground`}>{p.slug}</td>
                  <td data-label="Sections" className={td}>{p.sections.length}</td>
                  <td className={`${td} text-right`}>
                    <button type="button" onClick={() => set({ id: p.id })} className={smallButton}>
                      Edit<span className="sr-only"> {p.title}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(id === "new" || editing) && <PageDialog key={id} page={editing ?? null} onClose={() => set({ id: null })} />}
    </section>
  );
}

// Each section keeps one key for its life, so removing one leaves the other
// sections' editors (and what's typed in them) where they are.
let nextKey = 0;
const keyed = (s: PageSection) => ({ ...s, key: nextKey++ });

function PageDialog({ page, onClose }: { page: SitePage | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const title = page ? `Edit ${page.title}` : "Add page";
  // A new page's slug follows its title until staff type their own.
  const [slug, setSlug] = useState(page?.slug ?? "");
  const [slugTyped, setSlugTyped] = useState(!!page);
  const [sections, setSections] = useState(() => (page?.sections ?? []).map(keyed));
  const [confirming, setConfirming] = useState(false);
  const setSection = (key: number, change: Partial<PageSection>) =>
    setSections((all) => all.map((s) => (s.key === key ? { ...s, ...change } : s)));

  const done = () => {
    queryClient.invalidateQueries({ queryKey: pagesQuery.queryKey });
    onClose();
  };
  const save = useMutation({
    mutationFn: (f: FormData) =>
      savePage(
        { slug, title: String(f.get("title")), sections: sections.map(({ title, body }) => ({ title, body })) },
        page?.id,
      ),
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: deletePage, onSuccess: done });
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
            <span className={fieldLabel}>Page title</span>
            <input
              name="title"
              defaultValue={page?.title}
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
              title="Lowercase letters, numbers and dashes, like our-policy"
              className={input}
            />
          </label>
        </div>

        <fieldset className="flex flex-col gap-5">
          <legend className={`${fieldLabel} mb-2`}>Sections</legend>
          <p className="text-xs text-muted-foreground">Shown in this order, like the questions on the policy page.</p>
          {sections.map((s, i) => (
            <fieldset key={s.key} className="flex flex-col gap-3 border-l-2 border-border pl-4">
              <legend className="mb-2 text-sm">Section {i + 1}</legend>
              <label className="flex flex-col gap-2">
                <span className={fieldLabel}>Title</span>
                <input
                  value={s.title}
                  onChange={(e) => setSection(s.key, { title: e.target.value })}
                  maxLength={200}
                  className={input}
                />
              </label>
              <RichText label="Text" value={s.body} onChange={(body) => setSection(s.key, { body })} />
              <button
                type="button"
                onClick={() => setSections(sections.filter((x) => x.key !== s.key))}
                className="cursor-pointer self-start text-sm text-red-600 underline-offset-4 hover:underline"
              >
                Remove<span className="sr-only"> section {i + 1}</span>
              </button>
            </fieldset>
          ))}
          {sections.length < 50 && (
            <button
              type="button"
              onClick={() => setSections([...sections, keyed({ title: "", body: "" })])}
              className={`${smallButton} self-start`}
            >
              Add section
            </button>
          )}
        </fieldset>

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
          {page && (
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => setConfirming(true)}
              className="ml-auto cursor-pointer text-sm text-red-600 underline-offset-4 hover:underline disabled:opacity-50"
            >
              Delete
            </button>
          )}
          {page && confirming && (
            <ConfirmDialog
              title={`Delete ${page.title}?`}
              action="Delete"
              onConfirm={() => remove.mutate(page.id)}
              onClose={() => setConfirming(false)}
            >
              Links to it on the shop stop working.
            </ConfirmDialog>
          )}
        </div>
      </form>
    </Modal>
  );
}
