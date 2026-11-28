"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  FolderOpen,
  Gavel,
  LifeBuoy,
  LayoutDashboard,
  Menu,
  Scale,
  ShieldCheck,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { BrandMark } from "@/components/darktech";
import type { ViewerNav } from "@/components/app/access";
import { SignOutButton } from "@/components/app/sign-out-button";

type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };
type NavGroup = { title: string; items: NavItem[] };

const roleLabels: Record<string, string> = {
  STUDENT: "Reporter",
  RESEARCHER: "Researcher",
  MODERATOR: "Moderator",
  ADMIN: "Administrator",
};

const pageTitles: Record<string, string> = {
  "/dashboard": "Overview",
  "/incidents": "My reports",
  "/resources": "Support resources",
  "/settings/privacy": "Privacy settings",
  "/admin": "Admin overview",
  "/admin/queue": "Review queue",
  "/admin/court": "Agent court",
  "/admin/cases": "Cases",
};

function titleFor(pathname: string): string {
  if (pageTitles[pathname]) return pageTitles[pathname] ?? "PrivGuard";
  if (pathname.startsWith("/admin/incidents/")) return "Incident review";
  if (pathname.startsWith("/admin/court/")) return "Court run";
  if (pathname.startsWith("/incidents/")) return "Report detail";
  return "PrivGuard";
}

function navGroups(viewer: ViewerNav): NavGroup[] {
  const groups: NavGroup[] = [
    {
      title: "Workspace",
      items: [
        { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
        { href: "/incidents", label: "My reports", icon: ShieldCheck },
        { href: "/resources", label: "Support resources", icon: LifeBuoy },
      ],
    },
  ];

  if (viewer.isStaff) {
    groups.push({
      title: "Operations",
      items: [
        { href: "/admin", label: "Admin overview", icon: LayoutDashboard, exact: true },
        { href: "/admin/queue", label: "Review queue", icon: ShieldCheck },
        { href: "/admin/court", label: "Agent court", icon: Scale },
        { href: "/admin/cases", label: "Cases", icon: FolderOpen },
      ],
    });
  }

  groups.push({
    title: "Account",
    items: [{ href: "/settings/privacy", label: "Privacy settings", icon: Gavel }],
  });

  return groups;
}

function NavList({
  viewer,
  pathname,
  onNavigate,
}: {
  viewer: ViewerNav;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-1 flex-col gap-7 px-3 py-6" aria-label="Main navigation">
      {navGroups(viewer).map((group) => (
        <div key={group.title}>
          <p className="label mb-2 px-3">{group.title}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 border-l-2 px-3 py-2.5 text-sm transition-colors ${
                      active
                        ? "border-brand bg-brand-soft font-medium text-brand"
                        : "border-transparent text-muted hover:border-line-strong hover:bg-sunken hover:text-ink"
                    }`}
                  >
                    <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                    {active ? <ChevronRight size={14} className="ml-auto opacity-80" aria-hidden="true" /> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarInner({
  viewer,
  pathname,
  onNavigate,
}: {
  viewer: ViewerNav;
  pathname: string;
  onNavigate?: () => void;
}) {
  const initials = viewer.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-line px-5 py-5">
        <BrandMark className="size-8" />
        <div className="min-w-0">
          <p className="font-sans text-[20px] font-medium leading-none tracking-[-0.02em] text-white">
            PrivGuard
          </p>
          <p className="label mt-2 mb-0">Incident intelligence</p>
        </div>
      </div>

      <NavList viewer={viewer} pathname={pathname} onNavigate={onNavigate} />

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 bg-sunken px-3 py-2.5 ring-1 ring-[var(--line)]">
          <span className="grid size-8 shrink-0 place-items-center border border-line bg-black font-mono text-[12px] font-medium text-brand">
            {initials || "PG"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-[12px] text-ink">{viewer.name}</p>
            <p className="truncate font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
              {roleLabels[viewer.role ?? ""] ?? viewer.role ?? "Member"}
            </p>
          </div>
          <SignOutButton compact />
        </div>
        <p className="mt-3 px-2 font-mono text-[11px] leading-relaxed text-muted">
          Agent output is advisory. Human reviewers decide every outcome.
        </p>
      </div>
    </div>
  );
}

export function AppShell({ viewer, children }: { viewer: ViewerNav; children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-100 focus:bg-white focus:px-3 focus:py-2 focus:font-mono focus:text-[12px] focus:text-[#121212]"
      >
        Skip to content
      </a>

      <aside className="no-print fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-surface lg:block">
        <SidebarInner viewer={viewer} pathname={pathname} />
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
          />
          <aside className="absolute inset-y-0 left-0 w-[17.5rem] max-w-[85vw] border-r border-line bg-surface shadow-[var(--shadow-lg)]">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 z-10 grid size-9 place-items-center border border-line text-muted hover:border-brand hover:text-brand"
            >
              <X size={16} aria-hidden="true" />
            </button>
            <SidebarInner viewer={viewer} pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-canvas/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            className="grid size-9 place-items-center border border-line bg-surface text-muted hover:border-brand hover:text-brand lg:hidden"
          >
            <Menu size={18} aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-baseline gap-3">
            <span className="shrink-0 font-sans text-[20px] font-medium tracking-[-0.02em] text-white">
              PrivGuard
            </span>
            <span className="hidden truncate font-mono text-[12px] uppercase tracking-[0.08em] text-muted sm:inline">
              {titleFor(pathname)}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden truncate font-mono text-[12px] text-muted md:inline">
              {viewer.name}
              <span className="text-muted/60"> / </span>
              <span className="uppercase tracking-[0.08em]">
                {roleLabels[viewer.role ?? ""] ?? viewer.role ?? "Member"}
              </span>
            </span>
            <SignOutButton />
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[92rem] px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
