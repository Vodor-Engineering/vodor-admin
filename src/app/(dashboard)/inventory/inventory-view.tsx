"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChoiceFilter, NoMatch, TextFilter, Th } from "@/components/column-filter";
import LoadError from "@/components/load-error";
import Pager from "@/components/pager";
import { ApiError, categoriesQuery, setStock, stockQuery, type StockRow } from "@/lib/api";
import { attrsLabel } from "@/lib/format";
import { badge, eyebrow, input, pageTitle, smallButton, table, tableBox, td } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";

const levels = [
  ["All", ""],
  ["Out of stock", "out"],
  ["Low stock", "low"],
] as const;

// ?level (out or low), ?category (an id, or none), ?q and ?page filter the list, from the column headers.
export default function InventoryView() {
  const { params, page, set } = useUrlState();
  const q = params.get("q") ?? "";
  const level = params.get("level") ?? "";
  const category = params.get("category") ?? "";
  const list = useQuery(stockQuery({ q, level, category, page }));
  const categories = useQuery(categoriesQuery);
  const filtered = !!(q || level || category);

  return (
    <section className="flex flex-col gap-8">
      <header>
        <p className={eyebrow}>Catalog</p>
        <h1 className={`${pageTitle} mt-2`}>Inventory</h1>
        <p className="mt-2 text-sm">Pieces in stock for every variant, lowest first. Low is 5 or fewer.</p>
      </header>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : !filtered && list.data.variants.length === 0 ? (
        <p className="text-sm">No products yet.</p>
      ) : (
        <>
          <div className={tableBox}>
            <table className={table}>
              <thead className="border-b border-border">
                <tr>
                  <Th filter={<TextFilter column="Product" label="Product name" value={q} onChange={(v) => set({ q: v, page: null })} />}>
                    Product
                  </Th>
                  <Th
                    filter={
                      <ChoiceFilter
                        column="Category"
                        options={[["All categories", ""], ...(categories.data ?? []).map((c) => [c.name, c.id] as const), ["No category", "none"]]}
                        value={category}
                        onChange={(v) => set({ category: v, page: null })}
                      />
                    }
                  >
                    Category
                  </Th>
                  <Th>Variant</Th>
                  <Th filter={<ChoiceFilter column="Stock" options={levels} value={level} onChange={(v) => set({ level: v, page: null })} />}>
                    Stock
                  </Th>
                </tr>
              </thead>
              <tbody>
                {list.data.variants.length === 0 && (
                  <NoMatch span={4} what="variants" onClear={() => set({ q: null, level: null, category: null, page: null })} />
                )}
                {list.data.variants.map((v) => (
                  <StockLine key={v.variant_id} v={v} />
                ))}
              </tbody>
            </table>
          </div>
          <Pager meta={list.data.meta} onPage={(p) => set({ page: p })} />
        </>
      )}
    </section>
  );
}

function StockLine({ v }: { v: StockRow }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const variant = attrsLabel(v.attrs);
  const name = variant ? `${v.title} (${variant})` : v.title;
  const save = useMutation({
    mutationFn: (stock: number) => setStock(v.variant_id, stock),
    onSuccess: () => {
      setSaved(true);
      for (const key of ["stock", "products", "dashboard"]) queryClient.invalidateQueries({ queryKey: [key] });
    },
  });

  return (
    <tr className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
      <td className={`${td} font-medium`}>
        {v.title}
        {!v.active && <span className={`${badge} ml-2 bg-muted text-muted-foreground`}>Draft</span>}
      </td>
      <td data-label="Category" className={td}>{v.category || "None"}</td>
      <td data-label="Variant" className={td}>{variant || "One size"}</td>
      <td data-label="Stock" className={td}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSaved(false);
            save.mutate(Number(new FormData(e.currentTarget).get("stock")));
          }}
          className="flex flex-wrap items-center gap-2"
        >
          {/* key: a refetched count (e.g. after a sale) replaces the shown one */}
          <input
            key={v.stock}
            name="stock"
            type="number"
            min={0}
            max={1_000_000}
            required
            defaultValue={v.stock}
            aria-label={`Stock of ${name}`}
            onChange={() => setSaved(false)}
            className={`${input} h-9 max-w-24 ${v.stock === 0 ? "text-red-600!" : ""}`}
          />
          <button type="submit" disabled={save.isPending} className={smallButton}>
            Save<span className="sr-only"> stock of {name}</span>
          </button>
          {saved && (
            <span role="status" className="text-xs text-muted-foreground">
              Saved
            </span>
          )}
          {save.error && (
            <span role="alert" className="text-xs text-red-600">
              {save.error instanceof ApiError ? save.error.message : "Can't reach the server."}
            </span>
          )}
        </form>
      </td>
    </tr>
  );
}
