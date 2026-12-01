"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { ApiError, uploadImage } from "@/lib/api";
import { smallButton } from "@/lib/styles";
import { toWebp } from "@/lib/webp";

type Props = {
  label: string; // one image, like "Photo": alt text and button names count from it
  folder: "products" | "categories" | "banners";
  max: number;
  value: string[]; // public URLs, the first is the cover
  onChange: Dispatch<SetStateAction<string[]>>;
  onBusy: (busy: boolean) => void; // the form shouldn't save mid-upload
};

// Photos picked from the device, in whatever format: each becomes a WebP in the
// browser (lib/webp), then is uploaded.
export default function ImagePicker({ label, folder, max, value, onChange, onBusy }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const add = async (files: File[]) => {
    setError("");
    setBusy(true);
    onBusy(true);
    try {
      for (const file of files.slice(0, max - value.length)) {
        const webp = await toWebp(file).catch(() => null);
        if (!webp) {
          setError(`Can't read ${file.name}. Choose a photo, like a JPG or PNG.`);
          break;
        }
        const url = await uploadImage(folder, webp);
        onChange((v) => [...v, url]);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Can't reach the server. Try again.");
    } finally {
      setBusy(false);
      onBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {value.map((url, i) => (
            <li key={url} className="relative flex w-24 flex-col items-center gap-1 text-xs">
              {/* eslint-disable-next-line @next/next/no-img-element -- already a small WebP, nothing to optimise */}
              <img src={url} alt={`${label} ${i + 1}`} className="size-24 rounded-md border border-border object-cover" />
              {max > 1 && i === 0 && (
                <span className="absolute top-1 left-1 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">
                  Cover
                </span>
              )}
              <button
                type="button"
                onClick={() => onChange((v) => v.filter((u) => u !== url))}
                className="cursor-pointer text-red-600 underline-offset-4 hover:underline"
              >
                Remove<span className="sr-only"> {`${label} ${i + 1}`.toLowerCase()}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {value.length < max && (
        <label
          className={`${smallButton} self-start has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring ${busy ? "opacity-50" : ""}`}
        >
          <span aria-live="polite">{busy ? "Uploading…" : max > 1 ? `Add ${label.toLowerCase()}s` : `Choose ${label.toLowerCase()}`}</span>
          <input
            type="file"
            accept="image/*"
            multiple={max > 1}
            disabled={busy}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = ""; // the same file can be picked again after a remove
              if (files.length) add(files);
            }}
            className="sr-only"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
