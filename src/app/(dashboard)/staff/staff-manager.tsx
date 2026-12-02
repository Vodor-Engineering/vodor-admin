"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import FilterPills from "@/components/filter-pills";
import LoadError from "@/components/load-error";
import SearchBox from "@/components/search-box";
import { meQuery, staffQuery, type StaffMember } from "@/lib/api";
import { eyebrow, pageTitle, primaryButton, smallButton, table, tableBox, td, th } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";
import StaffForm from "./staff-form";

const roles = [
  ["Any role", ""],
  ["Owners", "owner"],
  ["Staff", "staff"],
] as const;
const states = [
  ["Any status", ""],
  ["Active", "active"],
  ["Disabled", "disabled"],
] as const;

// shortcut: plain <table>, a shop has a handful of staff; move to TanStack Table
// when lists need sorting or paging (products, orders).
// ?role, ?status and ?q filter the list, all of it loaded, so here.
export default function StaffManager() {
  const { params, set } = useUrlState();
  const role = params.get("role") ?? "";
  const state = params.get("status") ?? "";
  const q = params.get("q")?.toLowerCase() ?? "";
  const { data: me } = useQuery(meQuery); // the layout renders us only once this is loaded
  const isOwner = me?.role === "owner";
  const list = useQuery({ ...staffQuery, enabled: isOwner });
  const [editing, setEditing] = useState<StaffMember | "new" | null>(null);
  const shown = (list.data ?? []).filter(
    (s) =>
      (!role || s.role === role) &&
      (!state || s.active === (state === "active")) &&
      (s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)),
  );

  if (!me) return null;
  if (!isOwner) return <p className="text-sm">Only the owner can manage staff.</p>;

  return (
    <section className="flex flex-col gap-8">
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

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <FilterPills label="Role" options={roles} value={role} onChange={(v) => set({ role: v })} />
          <FilterPills label="Status" options={states} value={state} onChange={(v) => set({ status: v })} />
        </div>
        <SearchBox value={params.get("q") ?? ""} label="Search staff" placeholder="Name or email" onSearch={(v) => set({ q: v })} />
      </div>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : shown.length === 0 ? (
        <p className="text-sm">No staff match.</p>
      ) : (
        <div className={tableBox}>
          <table className={table}>
            <thead className="border-b border-border">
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
              {shown.map((s) => (
                <tr key={s.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/50">
                  <td className={`${td} font-medium whitespace-nowrap`}>
                    {s.name}
                    {s.id === me.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                  </td>
                  <td data-label="Email" className={td}>{s.email}</td>
                  <td data-label="Role" className={td}>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                        s.role === "owner" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {s.role}
                    </span>
                  </td>
                  <td data-label="Sections" className={td}>
                    {/* inline-block: on phones the cell's label would otherwise count as the first word */}
                    <span className="inline-block capitalize">
                      {s.role === "owner" ? "All" : s.sections.join(", ") || "None"}
                    </span>
                  </td>
                  <td data-label="Status" className={`${td} whitespace-nowrap`}>
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden
                        className={`size-2 rounded-full ${s.active ? "bg-green-500" : "border border-input"}`}
                      />
                      {s.active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td data-label="Last login" className={`${td} whitespace-nowrap text-muted-foreground`}>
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
