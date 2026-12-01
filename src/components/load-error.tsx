import { ApiError } from "@/lib/api";

// What a failed query shows: a 403 means the account lacks the section; otherwise the API's own
// message (like "Product not found.") or, when there was no answer, that the server is unreachable.
export default function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  if (error instanceof ApiError && error.status === 403) {
    return <p className="text-sm">Your account doesn&apos;t have access to this section.</p>;
  }
  return (
    <p role="alert" className="text-sm">
      {error instanceof ApiError ? error.message : "Can't reach the server."}{" "}
      <button type="button" onClick={retry} className="underline underline-offset-4">
        Retry
      </button>
    </p>
  );
}
