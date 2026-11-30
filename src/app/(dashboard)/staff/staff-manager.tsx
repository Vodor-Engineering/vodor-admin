"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { meQuery, staffQuery, type StaffMember } from "@/lib/api";
import { eyebrow, pageTitle, primaryButton, smallButton } from "@/lib/styles";
import StaffForm from "./staff-form";

const th = "px-4 py-3 text-[11px] font-medium tracking-[0.12em] text-sand-ink uppercase";
const td = "px-4 py-4 align-middle";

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
    <section className="flex max-w-6xl flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={eyebrow}>Team</p>
          <h1 className={`${pageTitle} mt-2`}>Staff</h1>
          <p className="mt-2 text-sm">Who can log in to the admin, and which sections they can use.</p>
        </div>
        <button type="button" onClick={() => setEditing("new")} className={primaryButton}>
          Add staff
        </button>
      </header>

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
        <p className="text-sm text-sand-ink">Loading…</p>
      ) : list.isError ? (
        <button type="button" onClick={() => list.refetch()} className="self-start text-sm underline underline-offset-4">
          Couldn&apos;t load staff. Retry
        </button>
      ) : (
        // relative: keeps the sr-only "Actions" label inside the scroll box, so it can't widen the page.
        <div className="relative overflow-x-auto border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line">
              <tr>
                {["Name", "Email", "Role", "Sections", "Status", "Last login"].map((h) => (
                  <th key={h} scope="col" className={th}>
                    {h}
                  </th>
                ))}
                <th scope="col" className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((s) => (
                <tr key={s.id} className="border-b border-line last:border-0">
                  <td className={`${td} font-normal whitespace-nowrap`}>
                    {s.name}
                    {s.id === me.id && <span className="ml-2 text-xs font-light text-sand-ink">(you)</span>}
                  </td>
                  <td className={td}>{s.email}</td>
                  <td className={td}>
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-[11px] tracking-[0.08em] uppercase ${
                        s.role === "owner" ? "bg-navy text-light" : "bg-sand text-sand-ink"
                      }`}
                    >
                      {s.role}
                    </span>
                  </td>
                  <td className={`${td} capitalize`}>
                    {s.role === "owner" ? "All" : s.sections.join(", ") || "None"}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden
                        className={`size-2 rounded-full ${s.active ? "bg-navy" : "border border-ink/50"}`}
                      />
                      {s.active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className={`${td} whitespace-nowrap text-sand-ink`}>
                    {s.last_login_at ? new Date(s.last_login_at).toLocaleString() : "Never"}
                  </td>
                  <td className={`${td} text-right`}>
                    <button type="button" onClick={() => setEditing(s)} className={smallButton}>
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
