"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

// A page's filters and open dialog live in the URL, so a reload keeps them and
// other pages can link to them (e.g. the dashboard to /orders?status=pending).
// Callers must sit inside <Suspense>, as useSearchParams requires.
export function useUrlState() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const set = (changes: Record<string, string | number | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, String(v));
      else next.delete(k);
    }
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  };
  const page = Number(params.get("page")) || 1;
  return { params, page, set };
}
