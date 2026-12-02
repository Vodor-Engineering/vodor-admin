import { filterPill } from "@/lib/styles";

// One-choice filter buttons; counts, when given, show how many rows each choice keeps.
export default function FilterPills({
  label,
  options,
  value,
  counts,
  onChange,
}: {
  label: string;
  options: readonly (readonly [label: string, value: string])[];
  value: string;
  counts?: Record<string, number>;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([text, v]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`${filterPill} normal-case!`} // the labels are already cased
        >
          {text}
          {counts && " "}
          {counts && <span className="tabular-nums opacity-70">{counts[v] ?? 0}</span>}
        </button>
      ))}
    </div>
  );
}
