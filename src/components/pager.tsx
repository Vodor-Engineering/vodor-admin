import type { PageMeta } from "@/lib/api";
import { smallButton } from "@/lib/styles";

export default function Pager({ meta, onPage }: { meta: PageMeta; onPage: (page: number) => void }) {
  const last = Math.max(1, Math.ceil(meta.total / meta.per_page));
  if (last === 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center gap-4 text-sm">
      <button type="button" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} className={smallButton}>
        Previous
      </button>
      <span>
        Page {meta.page} of {last}
      </span>
      <button type="button" disabled={meta.page >= last} onClick={() => onPage(meta.page + 1)} className={smallButton}>
        Next
      </button>
    </nav>
  );
}
