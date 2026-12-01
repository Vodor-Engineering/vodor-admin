"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { isUnauthenticated, logout, meQuery } from "@/lib/api";

const sectionLinks = [
  { href: "/orders", label: "Orders", section: "orders" },
  { href: "/products", label: "Products", section: "products" },
  { href: "/inventory", label: "Inventory", section: "inventory" },
  { href: "/categories", label: "Categories", section: "categories" },
  { href: "/coupons", label: "Coupons", section: "coupons" },
  { href: "/banners", label: "Banners", section: "content" },
  { href: "/pages", label: "Pages", section: "content" },
  { href: "/customers", label: "Customers", section: "customers" },
  { href: "/messages", label: "Messages", section: "customers" }, // the API files the contact form under customers
  { href: "/reports", label: "Reports", section: "reports" },
  { href: "/settings", label: "Settings", section: "settings" },
];

// Client-side guard. The API is the real gate: the session cookie belongs to the
// API host, so proxy.ts can't read it. Every page in this group needs a login.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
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
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-sm text-sand-ink">
        <p className="font-italiana text-4xl text-ink">Vodor</p>
        {me.isError && !signedOut ? (
          <button type="button" onClick={() => me.refetch()} className="underline underline-offset-4">
            Can&apos;t reach the server. Retry
          </button>
        ) : (
          "Loading…"
        )}
      </main>
    );
  }

  // Only the sections this account has; owners have them all.
  const links = [
    { href: "/", label: "Dashboard" },
    ...sectionLinks.filter((l) => me.data.sections.includes(l.section)),
    ...(me.data.role === "owner" ? [{ href: "/staff", label: "Staff" }] : []),
  ];

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      {/* Phones: wordmark and account on one row, nav below. md+: a sidebar. */}
      <aside className="grid grid-cols-[1fr_auto] items-center bg-sand text-ink md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:items-stretch">
        <Link href="/" className="flex items-baseline gap-2 px-5 py-4 md:px-7 md:pt-8 md:pb-10">
          <span className="font-italiana text-3xl leading-none text-ink">Vodor</span>
          <span className="text-[10px] font-medium tracking-[0.2em] text-sand-ink uppercase">Admin</span>
        </Link>

        <div className="flex items-center gap-4 px-5 md:order-last md:flex-col md:items-start md:gap-3 md:border-t md:border-sand-ink/20 md:px-7 md:py-6">
          <div className="hidden text-sm sm:block">
            <p className="font-normal">{me.data.name}</p>
            <p className="text-xs text-sand-ink capitalize">{me.data.role}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/account"
              aria-current={pathname === "/account" ? "page" : undefined}
              className="rounded-full border border-ink/40 px-3.5 py-1.5 text-xs tracking-[0.06em] whitespace-nowrap uppercase transition-opacity hover:opacity-80 aria-[current=page]:border-navy aria-[current=page]:bg-navy aria-[current=page]:text-light"
            >
              Account
            </Link>
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              className="cursor-pointer rounded-full border border-ink/40 px-3.5 py-1.5 text-xs tracking-[0.06em] whitespace-nowrap uppercase transition-opacity hover:opacity-80 disabled:opacity-50"
            >
              Log out
            </button>
          </div>
        </div>

        <nav
          aria-label="Main"
          className="col-span-2 flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:px-4 md:pb-0"
        >
          {links.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-4 py-2 text-sm tracking-[0.06em] whitespace-nowrap uppercase transition-colors ${
                  active ? "bg-navy text-light" : "text-sand-ink hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-5 py-8 md:px-12 md:py-12">{children}</main>
    </div>
  );
}
