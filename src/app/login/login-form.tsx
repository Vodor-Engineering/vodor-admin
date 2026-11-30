"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, login, meQuery } from "@/lib/api";
import { alertBox, fieldLabel, input, primaryButton } from "@/lib/styles";

export default function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [shown, setShown] = useState(false);
  const mutation = useMutation({
    mutationFn: (f: FormData) =>
      login(String(f.get("email")), String(f.get("password")), f.get("remember") === "on"),
    onSuccess: (staff) => {
      queryClient.setQueryData(meQuery.queryKey, staff);
      router.replace("/");
    },
  });

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setShown(false); // a password field again, so the browser can offer to save it
        mutation.mutate(new FormData(e.currentTarget));
      }}
    >
      <label className="flex flex-col gap-2">
        <span className={fieldLabel}>Email</span>
        <input name="email" type="email" autoComplete="username" required className={input} />
      </label>
      {/* The toggle sits outside the <label>, or its name would join the field's. */}
      <div className="flex flex-col gap-2">
        <label htmlFor="password" className={fieldLabel}>
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={shown ? "text" : "password"}
            autoComplete="current-password"
            required
            className={`${input} pr-12`}
          />
          <button
            type="button"
            aria-label="Show password"
            aria-pressed={shown}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center text-sand-ink transition-colors hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy"
          >
            <EyeIcon off={shown} />
          </button>
        </div>
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="remember" className="size-4 accent-navy" />
        Remember me on this device for 30 days
      </label>
      {mutation.error && (
        <p role="alert" className={alertBox}>
          {mutation.error instanceof ApiError ? mutation.error.message : "Can't reach the server. Try again."}
        </p>
      )}
      <button type="submit" disabled={mutation.isPending} className={`${primaryButton} mt-3 w-full`}>
        {mutation.isPending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}

// Lucide's eye / eye-off icons (ISC licence).
function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {off ? (
        <>
          <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
          <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
          <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
          <path d="m2 2 20 20" />
        </>
      ) : (
        <>
          <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}
