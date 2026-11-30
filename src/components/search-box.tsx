import { input, smallButton } from "@/lib/styles";

// Searches on Enter or the button, not on every key, so each search is one request.
export default function SearchBox({
  value,
  label,
  placeholder,
  onSearch,
}: {
  value: string;
  label: string;
  placeholder: string;
  onSearch: (q: string) => void;
}) {
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(String(new FormData(e.currentTarget).get("q")).trim());
      }}
      className="flex w-full max-w-md items-center gap-2"
    >
      {/* key: a new value from the URL (e.g. Clear) resets the box */}
      <input
        key={value}
        name="q"
        type="search"
        aria-label={label}
        defaultValue={value}
        placeholder={placeholder}
        className={`${input} h-9`}
      />
      <button type="submit" className={smallButton}>
        Search
      </button>
      {value && (
        <button type="button" onClick={() => onSearch("")} className="cursor-pointer text-xs underline underline-offset-4">
          Clear
        </button>
      )}
    </form>
  );
}
