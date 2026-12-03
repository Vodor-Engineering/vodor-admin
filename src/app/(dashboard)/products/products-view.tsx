"use client";

import { useQuery } from "@tanstack/react-query";
import { ChoiceFilter, NoMatch, TextFilter, Th } from "@/components/column-filter";
import LoadError from "@/components/load-error";
import Pager from "@/components/pager";
import { categoriesQuery, productsQuery } from "@/lib/api";
import { taka } from "@/lib/format";
import { badge, eyebrow, pageTitle, primaryButton, secondaryButton, smallButton, table, tableBox, td, th } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";
import BulkAddDialog from "./bulk-add-dialog";
import ProductDialog from "./product-dialog";

const statuses = [
  ["All", ""],
  ["On shop", "active"],
  ["Draft", "hidden"],
] as const;
const stocks = [
  ["Any", ""],
  ["Out of stock", "out"],
] as const;

// ?q, ?category, ?status, ?stock and ?page filter the list, from the column headers; ?id=new adds a
// product (?copy=<id> starting from that one), ?id=<id> edits one, ?bulk=1 adds many from photos.
export default function ProductsView() {
  const { params, page, set } = useUrlState();
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const status = params.get("status") ?? "";
  const stock = params.get("stock") ?? "";
  const id = params.get("id");
  const list = useQuery(productsQuery({ q, category, status, stock, page }));
  const categories = useQuery(categoriesQuery);
  const filtered = !!(q || category || status || stock);

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={eyebrow}>Catalog</p>
          <h1 className={`${pageTitle} mt-2`}>Products</h1>
          <p className="mt-2 text-sm">Everything in the shop, drafts included, newest first.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => set({ bulk: 1 })} className={secondaryButton}>
            Add from photos
          </button>
          <button type="button" onClick={() => set({ id: "new" })} className={primaryButton}>
            Add product
          </button>
        </div>
      </header>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : !filtered && list.data.products.length === 0 ? (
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
                  <Th>Price</Th>
                  <Th filter={<ChoiceFilter column="Stock" options={stocks} value={stock} onChange={(v) => set({ stock: v, page: null })} />}>
                    Stock
                  </Th>
                  <Th filter={<ChoiceFilter column="Status" options={statuses} value={status} onChange={(v) => set({ status: v, page: null })} />}>
                    Status
                  </Th>
                  <th scope="col" className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.data.products.length === 0 && (
                  <NoMatch span={6} what="products" onClear={() => set({ q: null, category: null, status: null, stock: null, page: null })} />
                )}
                {list.data.products.map((p) => {
                  const stock = (p.variants ?? []).reduce((n, v) => n + v.stock, 0);
                  return (
                    <tr key={p.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
                      <td className={`${td} font-medium`}>
                        <span className="flex items-center gap-3">
                          {p.images[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element -- already a small WebP, nothing to optimise
                            <img src={p.images[0]} alt="" className="size-10 shrink-0 rounded-md border border-border object-cover" />
                          ) : (
                            <span className="size-10 shrink-0 rounded-md border border-border bg-muted" />
                          )}
                          {p.title}
                        </span>
                      </td>
                      <td data-label="Category" className={td}>{p.category?.name ?? "None"}</td>
                      <td data-label="Price" className={`${td} whitespace-nowrap`}>{taka(p.price)}</td>
                      <td data-label="Stock" className={`${td} whitespace-nowrap ${stock ? "" : "text-red-600"}`}>
                        {stock ? `${stock} pcs` : "Out of stock"}
                      </td>
                      <td data-label="Status" className={`${td} whitespace-nowrap`}>
                        <span className={`${badge} ${p.active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                          {p.active ? "On shop" : "Draft"}
                        </span>
                        {p.featured && <span className="ml-2 text-xs text-muted-foreground">Featured</span>}
                      </td>
                      <td className={`${td} text-right`}>
                        <button type="button" onClick={() => set({ id: p.id })} className={smallButton}>
                          Edit<span className="sr-only"> {p.title}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager meta={list.data.meta} onPage={(p) => set({ page: p })} />
        </>
      )}

      {id && (
        <ProductDialog
          key={`${id}${params.get("copy")}`}
          id={id}
          copyOf={params.get("copy")}
          onClose={() => set({ id: null, copy: null })}
          onDuplicate={(from) => set({ id: "new", copy: from })}
        />
      )}
      {params.get("bulk") && <BulkAddDialog onClose={() => set({ bulk: null })} />}
    </section>
  );
}
