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
import type { ViewerNav } from "@/components/app/access";
import { ThemeToggle } from "@/components/app/theme-toggle";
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
    <nav className="flex flex-1 flex-col gap-6 px-3 py-5" aria-label="Main navigation">
      {navGroups(viewer).map((group) => (
        <div key={group.title}>
          <p className="mb-2 px-3 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-faint">
            {group.title}
          </p>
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
                    className={`group flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-sm transition-colors ${
                      active
                        ? "bg-brand-soft font-semibold text-brand"
                        : "text-muted hover:bg-sunken hover:text-ink"
                    }`}
                  >
                    <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                    {active ? <ChevronRight size={14} className="ml-auto opacity-70" aria-hidden="true" /> : null}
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
        <span className="grid size-9 place-items-center rounded-[var(--radius-md)] bg-brand text-brand-ink">
          <ShieldCheck size={19} strokeWidth={2} aria-hidden="true" />
        </span>
        <div>
          <p className="font-display text-lg leading-none tracking-tight text-ink-strong">PrivGuard</p>
          <p className="mt-1 text-[0.65rem] uppercase tracking-[0.14em] text-faint">Incident intelligence</p>
        </div>
      </div>

      <NavList viewer={viewer} pathname={pathname} onNavigate={onNavigate} />

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-[var(--radius-md)] bg-sunken px-3 py-2.5">
          <span className="numeric grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand">
            {initials || "PG"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{viewer.name}</p>
            <p className="truncate text-xs text-faint">{roleLabels[viewer.role ?? ""] ?? viewer.role ?? "Member"}</p>
          </div>
          <SignOutButton compact />
        </div>
        <p className="mt-3 px-2 text-[0.65rem] leading-relaxed text-faint">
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
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-ink"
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
              className="absolute right-3 top-4 z-10 grid size-8 place-items-center rounded-md border border-line text-muted hover:text-ink"
            >
              <X size={16} />
            </button>
            <SidebarInner viewer={viewer} pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            className="grid size-9 place-items-center rounded-[var(--radius-sm)] border border-line bg-surface text-muted hover:text-brand lg:hidden"
          >
            <Menu size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{titleFor(pathname)}</p>
            <p className="hidden truncate text-xs text-faint sm:block">
              Privacy-preserving reporting · supervised by people
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span className="numeric hidden rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-xs text-muted sm:inline-block">
              {roleLabels[viewer.role ?? ""] ?? viewer.role ?? "Member"}
            </span>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[92rem] px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
