"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  FileText,
  FolderTree,
  Images,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingCart,
  Stamp,
  Ticket,
  User,
  UserCog,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import LiveOrders, { SoundToggle } from "@/components/live-orders";
import Logo from "@/components/logo";
import { isUnauthenticated, logout, meQuery } from "@/lib/api";

const sectionLinks = [
  { href: "/orders", label: "Orders", section: "orders", icon: ShoppingCart },
  { href: "/products", label: "Products", section: "products", icon: Package },
  { href: "/inventory", label: "Inventory", section: "inventory", icon: Warehouse },
  { href: "/categories", label: "Categories", section: "categories", icon: FolderTree },
  { href: "/coupons", label: "Coupons", section: "coupons", icon: Ticket },
  { href: "/banners", label: "Banners", section: "content", icon: Images },
  { href: "/pages", label: "Pages", section: "content", icon: FileText },
  { href: "/customers", label: "Customers", section: "customers", icon: Users },
  { href: "/messages", label: "Messages", section: "customers", icon: Mail }, // the API files the contact form under customers
  { href: "/reports", label: "Reports", section: "reports", icon: BarChart3 },
  { href: "/watermark", label: "Watermark", section: "settings", icon: Stamp },
  { href: "/settings", label: "Settings", section: "settings", icon: Settings },
];

// A sidebar link, as in the vent-sports admin: orange when it's the open page.
const navLink = (active: boolean) =>
  `flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors ${
    active
      ? "bg-primary text-primary-foreground"
      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
  }`;

const collapsedKey = "vodor-sidebar-collapsed";

// Client-side guard: a 401 sends the browser to /login (providers.tsx). The API is the real gate:
// the session cookie belongs to the API host, so proxy.ts can't read it. Every page in this group needs a login.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const me = useQuery(meQuery);
  const signedOut = isUnauthenticated(me.error);

  const logoutMutation = useMutation({
    mutationFn: logout,
    // A full page load drops every cached query, so nothing of this session survives.
    onSettled: () => window.location.assign("/login"),
  });

  // Phones and tablets: the sidebar slides in from the menu button.
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  // Desktop: the sidebar can shrink to an icon strip; this browser remembers the choice.
  // The server render gives false, which is safe: nothing that reads it renders before the login check.
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false; // Node has its own localStorage, which warns
    try {
      return localStorage.getItem(collapsedKey) === "1";
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () => {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(collapsedKey, collapsed ? "0" : "1");
    } catch {}
  };
  // Desktop only: hides the text when the sidebar is an icon strip (screen readers still get it).
  const label = collapsed ? "lg:sr-only" : "";

  if (!me.data) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-sm text-muted-foreground">
        <Logo className="h-14 text-foreground" />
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

  const orders = me.data.sections.includes("orders"); // gets new orders live
  // Only the sections this account has; owners have them all.
  const links = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    ...sectionLinks.filter((l) => me.data.sections.includes(l.section)),
    ...(me.data.role === "owner" ? [{ href: "/staff", label: "Staff", icon: UserCog }] : []),
  ];

  return (
    <div className="flex-1">
      <div className="fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between border-b border-sidebar-border bg-sidebar px-4 text-sidebar-foreground lg:hidden">
        <Link href="/" onClick={closeMenu}>
          <Logo className="h-9 text-white" />
        </Link>
        <button
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          onClick={() => setMenuOpen(!menuOpen)}
          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-md transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {menuOpen && <div aria-hidden className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={closeMenu} />}

      {/* invisible while slid away, so its links aren't tabbable off-screen */}
      <aside
        id="sidebar"
        className={`fixed top-16 left-0 z-40 flex h-[calc(100dvh-4rem)] w-64 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[translate,visibility,width] lg:visible lg:top-0 lg:h-dvh lg:translate-x-0 ${
          menuOpen ? "translate-x-0" : "invisible -translate-x-full"
        } ${collapsed ? "lg:w-16" : ""}`}
      >
        {/* phones and tablets have the logo in the top bar */}
        {collapsed ? (
          <div className="border-b border-sidebar-border p-3 max-lg:hidden">
            <Link href="/" title="Dashboard" className="block w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element -- the app icon, already small */}
              <img src="/icon.png" alt="Vodor" className="size-10 rounded-md" />
            </Link>
          </div>
        ) : (
          <div className="border-b border-sidebar-border p-4 max-lg:hidden">
            <Link href="/" className="block w-fit">
              <Logo className="h-10 text-white" />
            </Link>
            <p className="mt-1 text-xs text-sidebar-foreground/60">Admin Panel</p>
          </div>
        )}

        <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto p-3">
          {links.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={closeMenu}
                aria-current={active ? "page" : undefined}
                title={collapsed ? l.label : undefined}
                className={navLink(active)}
              >
                <l.icon className="size-4 shrink-0" />
                <span className={label}>{l.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-sidebar-border p-3">
          <div className={`px-3 pt-1 pb-2 ${collapsed ? "lg:hidden" : ""}`}>
            <p className="truncate text-sm font-medium text-white">{me.data.name}</p>
            <p className="text-xs text-sidebar-foreground/60 capitalize">{me.data.role}</p>
          </div>
          {orders && (
            <SoundToggle
              className={`${navLink(false)} w-full cursor-pointer`}
              textClass={label}
              title={collapsed ? "New order sound" : undefined}
            />
          )}
          <Link
            href="/account"
            onClick={closeMenu}
            aria-current={pathname === "/account" ? "page" : undefined}
            title={collapsed ? "Account" : undefined}
            className={navLink(pathname === "/account")}
          >
            <User className="size-4 shrink-0" />
            <span className={label}>Account</span>
          </Link>
          <button
            type="button"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
            title={collapsed ? "Log out" : undefined}
            className={`${navLink(false)} w-full cursor-pointer disabled:opacity-50`}
          >
            <LogOut className="size-4 shrink-0" />
            <span className={label}>Log out</span>
          </button>
        </div>
      </aside>

      <div className={`pt-16 transition-[padding] lg:pt-0 ${collapsed ? "lg:pl-16" : "lg:pl-64"}`}>
        <header className="flex h-14 items-center border-b bg-background px-6 max-lg:hidden">
          <button
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            aria-controls="sidebar"
            onClick={toggleCollapsed}
            className="-ml-2 inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        </header>
        <main className="min-w-0 p-4 lg:p-6">{children}</main>
      </div>
      {orders && <LiveOrders />}
    </div>
  );
}
