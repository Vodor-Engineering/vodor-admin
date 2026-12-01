"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import ConfirmDialog from "@/components/confirm-dialog";
import { ApiError, deleteStaff, meQuery, saveStaff, staffQuery, type Staff, type StaffMember } from "@/lib/api";
import {
  alertBox,
  fieldLabel,
  input,
  primaryButton,
  secondaryButton,
  toggle,
  toggleInput,
  toggleLabel,
} from "@/lib/styles";

type Props = {
  member: StaffMember | null; // null: adding a new account
  me: Staff;
  allSections: string[];
  onDone: () => void;
};

// A modal <dialog>: the browser handles focus, Esc and the backdrop.
export default function StaffForm({ member, me, allSections, onDone }: Props) {
  const queryClient = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  // The API refuses these for your own account, so the form doesn't offer them.
  const isSelf = member?.id === me.id;
  const [role, setRole] = useState(member?.role ?? "staff");
  const [confirming, setConfirming] = useState(false);
  const title = member ? `Edit ${member.name}` : "Add staff";

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const done = () => {
    queryClient.invalidateQueries({ queryKey: staffQuery.queryKey });
    if (isSelf) queryClient.invalidateQueries({ queryKey: meQuery.queryKey });
    onDone();
  };
  const save = useMutation({
    mutationFn: (f: FormData) =>
      saveStaff(
        {
          name: String(f.get("name")),
          email: String(f.get("email")),
          role,
          sections: role === "staff" ? f.getAll("sections").map(String) : [],
          active: isSelf || f.get("active") === "on",
          password: String(f.get("password") ?? ""),
        },
        member?.id,
      ),
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: deleteStaff, onSuccess: done });
  const error = save.error ?? remove.error;

  return (
    <dialog
      ref={dialog}
      onClose={(e) => e.target === e.currentTarget && onDone()} // not the nested ConfirmDialog's close
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-lg border bg-background text-foreground shadow-lg backdrop:bg-black/50"
    >
      <form
        aria-label={title}
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
        className="flex flex-col gap-6 p-6 md:p-8"
      >
        <h2 className="text-lg leading-none font-semibold">{title}</h2>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Name</span>
            <input name="name" defaultValue={member?.name} required className={input} />
          </label>
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Email</span>
            <input name="email" type="email" defaultValue={member?.email} required autoComplete="off" className={input} />
          </label>
        </div>

        <fieldset disabled={isSelf} className="flex flex-col gap-3">
          <legend className={`${fieldLabel} mb-3`}>Role</legend>
          <div className="flex flex-wrap gap-2">
            {(["staff", "owner"] as const).map((r) => (
              <label key={r} className={toggleLabel}>
                <input
                  type="radio"
                  name="role"
                  value={r}
                  checked={role === r}
                  onChange={() => setRole(r)}
                  className={toggleInput}
                />
                <span className={toggle}>{r}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {role === "staff" ? (
          <fieldset>
            <legend className={`${fieldLabel} mb-3`}>Sections</legend>
            <div className="flex flex-wrap gap-2">
              {allSections.map((s) => (
                <label key={s} className={toggleLabel}>
                  <input
                    type="checkbox"
                    name="sections"
                    value={s}
                    defaultChecked={member?.sections.includes(s)}
                    className={toggleInput}
                  />
                  <span className={toggle}>{s}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
            Owners can use every section and manage staff.
          </p>
        )}

        {!isSelf && (
          <>
            <label className="flex flex-col gap-2">
              <span className={fieldLabel}>{member ? "New password" : "Password"}</span>
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                required={!member}
                minLength={10}
                maxLength={72}
                placeholder={member ? "Leave blank to keep the current one" : "10 to 72 characters"}
                className={input}
              />
              {member && <span className="text-xs text-muted-foreground">Setting one signs them out on every device.</span>}
            </label>
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" name="active" defaultChecked={member?.active ?? true} className="size-4 accent-primary" />
              Active (can log in)
            </label>
          </>
        )}

        {error && (
          <p role="alert" className={alertBox}>
            {error instanceof ApiError ? error.message : "Can't reach the server. Try again."}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
          <button type="submit" disabled={save.isPending} className={primaryButton}>
            {save.isPending ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={() => dialog.current?.close()} className={secondaryButton}>
            Cancel
          </button>
          {member && !isSelf && (
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => setConfirming(true)}
              className="ml-auto cursor-pointer text-sm text-red-600 underline-offset-4 hover:underline disabled:opacity-50"
            >
              Delete
            </button>
          )}
          {member && confirming && (
            <ConfirmDialog
              title={`Delete ${member.name}?`}
              action="Delete"
              onConfirm={() => remove.mutate(member.id)}
              onClose={() => setConfirming(false)}
            >
              They are signed out at once.
            </ConfirmDialog>
          )}
        </div>
      </form>
    </dialog>
  );
}
