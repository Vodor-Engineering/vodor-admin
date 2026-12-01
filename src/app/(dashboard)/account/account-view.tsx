"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, changePassword, meQuery } from "@/lib/api";
import { alertBox, eyebrow, fieldLabel, input, pageTitle, primaryButton } from "@/lib/styles";

// Every staff member can change their own password; owners reset others' on /staff.
export default function AccountView() {
  const me = useQuery(meQuery).data; // the dashboard layout has loaded it
  const [mismatch, setMismatch] = useState(false);
  const change = useMutation({
    mutationFn: (p: { current: string; next: string }) => changePassword(p.current, p.next),
  });
  const error = mismatch
    ? "The new passwords don't match."
    : change.error && (change.error instanceof ApiError ? change.error.message : "Can't reach the server. Try again.");

  return (
    <section className="mx-auto flex max-w-xl flex-col gap-8">
      <header>
        <p className={eyebrow}>Account</p>
        <h1 className={`${pageTitle} mt-2`}>Your account</h1>
        {me && (
          <p className="mt-2 text-sm">
            Signed in as {me.name}, {me.email}.
          </p>
        )}
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          const next = String(f.get("new_password"));
          setMismatch(next !== f.get("repeat_password"));
          if (next !== f.get("repeat_password")) return;
          change.mutate({ current: String(f.get("current_password")), next }, { onSuccess: () => form.reset() });
        }}
        onChange={() => change.isSuccess && change.reset()}
        className="flex flex-col gap-5 rounded-xl border bg-card shadow-sm p-6 md:p-8"
      >
        <h2 className="leading-none font-semibold">Change password</h2>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Current password</span>
          <input name="current_password" type="password" autoComplete="current-password" required className={input} />
        </label>
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>New password</span>
            <input
              name="new_password"
              type="password"
              autoComplete="new-password"
              required
              minLength={10}
              maxLength={72}
              aria-describedby="password-rule"
              className={input}
            />
          </label>
          <span id="password-rule" className="text-xs text-muted-foreground">
            10 to 72 characters.
          </span>
        </div>
        <label className="flex flex-col gap-2">
          <span className={fieldLabel}>Repeat new password</span>
          <input name="repeat_password" type="password" autoComplete="new-password" required className={input} />
        </label>

        {error && (
          <p role="alert" className={alertBox}>
            {error}
          </p>
        )}
        <div className="flex flex-col gap-3 border-t border-border pt-6">
          <button type="submit" disabled={change.isPending} className={`${primaryButton} self-start`}>
            {change.isPending ? "Saving…" : "Change password"}
          </button>
          <p role="status" className="text-sm text-muted-foreground">
            {change.isSuccess ? "Password changed. Every other device is signed out; this one stays signed in." : ""}
          </p>
        </div>
      </form>
    </section>
  );
}
