import { fieldLabel, input, smallButton } from "@/lib/styles";

// Two days, both included. Applies on Enter or Show, like SearchBox. key: a range from the URL resets the fields.
export default function DateRange({
  from,
  to,
  fromLabel,
  onChange,
}: {
  from: string;
  to: string;
  fromLabel: string;
  onChange: (from: string | null, to: string | null) => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        onChange(String(f.get("from")), String(f.get("to")));
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <label className="flex flex-col gap-2">
        <span className={fieldLabel}>{fromLabel}</span>
        <input key={from} name="from" type="date" defaultValue={from} className={`${input} w-40`} />
      </label>
      <label className="flex flex-col gap-2">
        <span className={fieldLabel}>To</span>
        <input key={to} name="to" type="date" defaultValue={to} className={`${input} w-40`} />
      </label>
      <button type="submit" className={`${smallButton} h-9`}>
        Show
      </button>
      {(from || to) && (
        <button type="button" onClick={() => onChange(null, null)} className={`${smallButton} h-9`}>
          Any day
        </button>
      )}
    </form>
  );
}
