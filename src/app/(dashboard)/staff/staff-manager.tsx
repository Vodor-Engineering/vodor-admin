"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { meQuery, staffQuery, type StaffMember } from "@/lib/api";
import { primaryButton, secondaryButton } from "@/lib/styles";
import StaffForm from "./staff-form";

// shortcut: plain <table>, a shop has a handful of staff; move to TanStack Table
// when lists need sorting or paging (products, orders).
export default function StaffManager() {
  const { data: me } = useQuery(meQuery); // the layout renders us only once this is loaded
  const isOwner = me?.role === "owner";
  const list = useQuery({ ...staffQuery, enabled: isOwner });
  const [editing, setEditing] = useState<StaffMember | "new" | null>(null);

  if (!me) return null;
  if (!isOwner) return <p className="text-sm">Only the owner can manage staff.</p>;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Staff</h1>
        <button type="button" onClick={() => setEditing("new")} className={primaryButton}>
          Add staff
        </button>
      </div>

      {editing && (
        <StaffForm
          key={editing === "new" ? "new" : editing.id}
          member={editing === "new" ? null : editing}
          me={me}
          // Only an owner gets here, and an owner's sections are every section.
          allSections={me.sections}
          onDone={() => setEditing(null)}
        />
      )}

      {list.isPending ? (
        <p className="text-sm text-neutral-500">Loading…</p>
      ) : list.isError ? (
        <button type="button" onClick={() => list.refetch()} className="self-start text-sm underline">
          Couldn&apos;t load staff. Retry
        </button>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 text-neutral-500 dark:border-neutral-800">
              <tr>
                {["Name", "Email", "Role", "Sections", "Status", "Last login", ""].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.data.map((s) => (
                <tr key={s.id} className="border-b border-neutral-100 dark:border-neutral-900">
                  <td className="px-3 py-2">
                    {s.name}
                    {s.id === me.id && <span className="text-neutral-500"> (you)</span>}
                  </td>
                  <td className="px-3 py-2">{s.email}</td>
                  <td className="px-3 py-2 capitalize">{s.role}</td>
                  <td className="px-3 py-2">{s.role === "owner" ? "All" : s.sections.join(", ") || "None"}</td>
                  <td className="px-3 py-2">{s.active ? "Active" : "Disabled"}</td>
                  <td className="px-3 py-2">
                    {s.last_login_at ? new Date(s.last_login_at).toLocaleString() : "Never"}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button type="button" onClick={() => setEditing(s)} className={secondaryButton}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
