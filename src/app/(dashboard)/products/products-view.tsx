"use client";

import { useQuery } from "@tanstack/react-query";
import LoadError from "@/components/load-error";
import Pager from "@/components/pager";
import SearchBox from "@/components/search-box";
import { productsQuery } from "@/lib/api";
import { taka } from "@/lib/format";
import { badge, eyebrow, pageTitle, primaryButton, smallButton, table, tableBox, td, th } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";
import ProductDialog from "./product-dialog";

// ?q and ?page filter the list; ?id=new adds a product, ?id=<id> edits one.
export default function ProductsView() {
  const { params, page, set } = useUrlState();
  const q = params.get("q") ?? "";
  const id = params.get("id");
  const list = useQuery(productsQuery({ q, page }));

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={eyebrow}>Catalog</p>
          <h1 className={`${pageTitle} mt-2`}>Products</h1>
          <p className="mt-2 text-sm">Everything in the shop, drafts included, newest first.</p>
        </div>
        <button type="button" onClick={() => set({ id: "new" })} className={primaryButton}>
          Add product
        </button>
      </header>

      <SearchBox value={q} label="Search products" placeholder="Product name" onSearch={(v) => set({ q: v, page: null })} />

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : list.data.products.length === 0 ? (
        <p className="text-sm">No products{q ? " match" : " yet"}.</p>
      ) : (
        <>
          <div className={tableBox}>
            <table className={table}>
              <thead className="border-b border-border">
                <tr>
                  {["Product", "Category", "Price", "Stock", "Status"].map((h) => (
                    <th key={h} scope="col" className={th}>
                      {h}
                    </th>
                  ))}
                  <th scope="col" className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.data.products.map((p) => {
                  const stock = (p.variants ?? []).reduce((n, v) => n + v.stock, 0);
                  return (
                    <tr key={p.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
                      <td className={`${td} font-medium`}>{p.title}</td>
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

      {id && <ProductDialog key={id} id={id} onClose={() => set({ id: null })} />}
    </section>
  );
}
