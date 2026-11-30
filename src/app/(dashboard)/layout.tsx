"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { isUnauthenticated, logout, meQuery } from "@/lib/api";

// Client-side guard. The API is the real gate: the session cookie belongs to the
// API host, so proxy.ts can't read it. Every page in this group needs a login.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const me = useQuery(meQuery);
  const signedOut = isUnauthenticated(me.error);

  useEffect(() => {
    if (signedOut) router.replace("/login");
  }, [signedOut, router]);

  const logoutMutation = useMutation({
    mutationFn: logout,
    // A full page load drops every cached query, so nothing of this session survives.
    onSettled: () => window.location.assign("/login"),
  });

  if (!me.data) {
    return (
      <main className="flex flex-1 items-center justify-center p-8 text-sm text-neutral-500">
        {me.isError && !signedOut ? (
          <button type="button" onClick={() => me.refetch()} className="underline">
            Can&apos;t reach the server. Retry
          </button>
        ) : (
          "Loading…"
        )}
      </main>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-neutral-200 px-6 py-3 dark:border-neutral-800">
        <nav aria-label="Main" className="flex items-center gap-4 text-sm">
          <span className="font-semibold tracking-tight">Vodor Admin</span>
          <Link href="/">Home</Link>
          {me.data.role === "owner" && <Link href="/staff">Staff</Link>}
        </nav>
        <div className="flex items-center gap-4 text-sm">
          <span>{me.data.name}</span>
          <button
            type="button"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
            className="rounded-md border border-neutral-300 px-3 py-1 dark:border-neutral-700"
          >
            Log out
          </button>
        </div>
      </header>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
