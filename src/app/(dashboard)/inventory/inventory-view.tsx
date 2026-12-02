"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import LoadError from "@/components/load-error";
import Pager from "@/components/pager";
import SearchBox from "@/components/search-box";
import { ApiError, categoriesQuery, setStock, stockQuery, type StockRow } from "@/lib/api";
import { attrsLabel } from "@/lib/format";
import { badge, eyebrow, filterPill, input, pageTitle, smallButton, table, tableBox, td, th } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";

const levels = [
  ["All", ""],
  ["Out of stock", "out"],
  ["Low stock", "low"],
] as const;

// ?level (out or low), ?category (an id, or none), ?q and ?page filter the list.
export default function InventoryView() {
  const { params, page, set } = useUrlState();
  const q = params.get("q") ?? "";
  const level = params.get("level") ?? "";
  const category = params.get("category") ?? "";
  const list = useQuery(stockQuery({ q, level, category, page }));
  const categories = useQuery(categoriesQuery);

  return (
    <section className="flex flex-col gap-8">
      <header>
        <p className={eyebrow}>Catalog</p>
        <h1 className={`${pageTitle} mt-2`}>Inventory</h1>
        <p className="mt-2 text-sm">Pieces in stock for every variant, lowest first. Low is 5 or fewer.</p>
      </header>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div role="group" aria-label="Stock level" className="flex flex-wrap gap-2">
          {levels.map(([label, l]) => (
            <button
              key={l}
              type="button"
              aria-pressed={level === l}
              onClick={() => set({ level: l, page: null })}
              className={`${filterPill} normal-case!`} // the labels are already cased
            >
              {label}
            </button>
          ))}
        </div>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => set({ category: e.target.value, page: null })}
          className={`${input} h-8 w-auto!`} // input is w-full
        >
          <option value="">All categories</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="none">No category</option>
        </select>
        <SearchBox value={q} label="Search inventory" placeholder="Product name" onSearch={(v) => set({ q: v, page: null })} />
      </div>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : list.data.variants.length === 0 ? (
        <p className="text-sm">{q || level || category ? "Nothing matches." : "No products yet."}</p>
      ) : (
        <>
          <div className={tableBox}>
            <table className={table}>
              <thead className="border-b border-border">
                <tr>
                  {["Product", "Variant", "Stock"].map((h) => (
                    <th key={h} scope="col" className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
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
