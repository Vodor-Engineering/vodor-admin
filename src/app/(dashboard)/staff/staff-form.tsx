"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, deleteStaff, meQuery, saveStaff, staffQuery, type Staff, type StaffMember } from "@/lib/api";
import { input, primaryButton, secondaryButton } from "@/lib/styles";

type Props = {
  member: StaffMember | null; // null: adding a new account
  me: Staff;
  allSections: string[];
  onDone: () => void;
};

export default function StaffForm({ member, me, allSections, onDone }: Props) {
  const queryClient = useQueryClient();
  // The API refuses these for your own account, so the form doesn't offer them.
  const isSelf = member?.id === me.id;
  const [role, setRole] = useState(member?.role ?? "staff");
  const title = member ? `Edit ${member.name}` : "Add staff";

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
    <form
      aria-label={title}
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(new FormData(e.currentTarget));
      }}
      className="flex max-w-xl flex-col gap-4 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Name
        <input name="name" defaultValue={member?.name} required className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Email
        <input name="email" type="email" defaultValue={member?.email} required autoComplete="off" className={input} />
      </label>

      <fieldset disabled={isSelf} className="flex gap-4 text-sm">
        <legend className="mb-1 font-medium">Role</legend>
        {(["staff", "owner"] as const).map((r) => (
          <label key={r} className="flex items-center gap-2 capitalize">
            <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} />
            {r}
          </label>
        ))}
      </fieldset>

      {role === "staff" ? (
        <fieldset className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <legend className="mb-1 font-medium">Sections</legend>
          {allSections.map((s) => (
            <label key={s} className="flex items-center gap-2 capitalize">
              <input type="checkbox" name="sections" value={s} defaultChecked={member?.sections.includes(s)} />
              {s}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="text-sm text-neutral-500">Owners can use every section and manage staff.</p>
      )}

      {!isSelf && (
        <>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={member?.active ?? true} />
            Active (can log in)
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            {member ? "New password (leave blank to keep the current one)" : "Password"}
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required={!member}
              minLength={10}
              maxLength={72}
              className={input}
            />
            {member && (
              <span className="font-normal text-neutral-500">Setting one signs them out on every device.</span>
            )}
          </label>
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error instanceof ApiError ? error.message : "Can't reach the server. Try again."}
        </p>
      )}

      <div className="flex gap-2">
        <button type="submit" disabled={save.isPending} className={primaryButton}>
          {save.isPending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onDone} className={secondaryButton}>
          Cancel
        </button>
        {member && !isSelf && (
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => {
              if (confirm(`Delete ${member.name}? They are signed out at once.`)) remove.mutate(member.id);
            }}
            className={`${secondaryButton} ml-auto text-red-600`}
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}
