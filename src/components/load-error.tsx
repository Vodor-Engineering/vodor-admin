import { ApiError } from "@/lib/api";

// What a failed query shows: a 403 means the account lacks the section.
export default function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  if (error instanceof ApiError && error.status === 403) {
    return <p className="text-sm">Your account doesn&apos;t have access to this section.</p>;
  }
  return (
    <button type="button" onClick={retry} className="self-start text-sm underline underline-offset-4">
      Couldn&apos;t load. Retry
    </button>
  );
}
