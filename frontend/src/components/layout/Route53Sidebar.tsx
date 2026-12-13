"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { useHostedZone } from "@/features/hosted-zones/queries";
import { cn } from "@/lib/cn";

interface SidebarLinkItem {
  label: string;
  href: string;
  matchExact?: boolean;
  matchPrefix?: string;
  badge?: "New" | "Soon";
  externalIndicator?: boolean;
}

interface SidebarGroup {
  id: string;
  heading: string;
  defaultOpen?: boolean;
  items: SidebarLinkItem[];
}

const TOP_LINKS: SidebarLinkItem[] = [
  { label: "Dashboard", href: "/dashboard", matchExact: true },
  { label: "Hosted zones", href: "/hosted-zones", matchPrefix: "/hosted-zones" },
  { label: "Health checks", href: "/health-checks", matchExact: true },
  { label: "Profiles", href: "/profiles", matchExact: true },
];

const COLLAPSIBLE_GROUPS: SidebarGroup[] = [
  {
    id: "ip-routing",
    heading: "IP-based routing",
    defaultOpen: true,
    items: [{ label: "CIDR collections", href: "/traffic-policies" }],
  },
  {
    id: "traffic-flow",
    heading: "Traffic flow",
    defaultOpen: true,
    items: [
      { label: "Traffic policies", href: "/traffic-policies", matchExact: true },
      { label: "Policy records", href: "/traffic-policies" },
    ],
  },
  {
    id: "domains",
    heading: "Domains",
    defaultOpen: true,
    items: [
      { label: "Registered domains", href: "/dashboard#register-domain" },
      { label: "Requests", href: "/dashboard#notifications" },
    ],
  },
  {
    id: "resolver",
    heading: "Resolver",
    defaultOpen: true,
    items: [
      { label: "VPCs", href: "/resolver", matchExact: true },
      { label: "Inbound endpoints", href: "/resolver" },
      { label: "Outbound endpoints", href: "/resolver" },
      { label: "Rules", href: "/resolver" },
    ],
  },
];

const FOOTER_LINKS: SidebarLinkItem[] = [
  { label: "DNS Firewall", href: "/resolver", externalIndicator: true },
  { label: "Application Recovery Controller", href: "/health-checks", externalIndicator: true },
];

function CurrentZoneSubNav({
  zoneId,
  onNavigate,
}: {
  zoneId: string;
  onNavigate?: () => void;
}) {
  const { data: zone } = useHostedZone(zoneId);

  return (
    <div className="border-t border-[var(--aws-border-subtle)] pt-2.5 pb-1">
      <div className="flex items-center gap-1.5 px-1 py-1 text-[13px] font-bold text-[var(--aws-text-primary)]">
        <span aria-hidden="true" className="text-[10px] leading-none">
          ▼
        </span>
        <span>Current zone</span>
      </div>
      <div className="pl-4">
        <div className="font-mono-tech truncate py-0.5 text-[12px] font-semibold text-[var(--aws-text-secondary)]">
          {zone?.domain_name ?? zoneId}
        </div>
        <Link
          href={`/hosted-zones/${zoneId}`}
          onClick={onNavigate}
          aria-current="page"
          className="block py-1 text-[13px] font-bold text-[var(--aws-primary)] hover:underline"
        >
          Records
        </Link>
      </div>
    </div>
  );
}

function SidebarLinks({
  pathname,
  activeZoneId,
  onNavigate,
}: {
  pathname: string;
  activeZoneId?: string;
  onNavigate?: () => void;
}) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const group of COLLAPSIBLE_GROUPS) {
      initial[group.id] = group.defaultOpen ?? true;
    }
    return initial;
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isLinkActive = (item: SidebarLinkItem) => {
    if (item.href.includes("#")) return false;
    if (item.matchPrefix) {
      return pathname === item.href || pathname.startsWith(`${item.matchPrefix}/`);
    }
    if (item.matchExact) {
      return pathname === item.href;
    }
    return false;
  };

  return (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3.5 py-3">
      <nav aria-label="Route 53 console sections" className="flex flex-col gap-2.5">
        {/* Top ungrouped items matching AWS Route 53 */}
        <ul className="flex flex-col gap-0.5">
          {TOP_LINKS.map((item) => {
            const active = isLinkActive(item);
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-[4px] px-1.5 py-1 text-[13px] transition-colors",
                    active
                      ? "font-bold text-[var(--aws-primary)]"
                      : "text-[var(--aws-text-primary)] hover:text-[var(--aws-primary)]"
                  )}
                >
                  <span>{item.label}</span>
                  {item.badge === "New" ? (
                    <span className="text-[11px] font-semibold text-[var(--aws-primary)]">
                      New
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>

        {activeZoneId ? (
          <CurrentZoneSubNav zoneId={activeZoneId} onNavigate={onNavigate} />
        ) : null}

        {/* Collapsible section groups with AWS Cloudscape triangles */}
        {COLLAPSIBLE_GROUPS.map((group) => {
          const isOpen = openGroups[group.id] ?? true;
          return (
            <div key={group.id} className="border-t border-[var(--aws-border-subtle)] pt-2">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(group.id)}
                className="flex w-full cursor-pointer items-center gap-1.5 px-1 py-1 text-left text-[13px] font-bold text-[var(--aws-text-primary)] hover:text-[var(--aws-primary)]"
              >
                <span aria-hidden="true" className="w-3 text-[10px] leading-none">
                  {isOpen ? "▼" : "▶"}
                </span>
                <span>{group.heading}</span>
              </button>

              {isOpen ? (
                <ul className="mt-0.5 flex flex-col gap-0.5 pl-4">
                  {group.items.map((item) => {
                    const active = isLinkActive(item);
                    return (
                      <li key={item.label}>
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-[4px] px-1.5 py-1 text-[13px] transition-colors",
                            active
                              ? "font-bold text-[var(--aws-primary)]"
                              : "text-[var(--aws-text-secondary)] hover:text-[var(--aws-primary)]"
                          )}
                        >
                          <span>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}

        {/* Bottom reference links matching AWS Route 53 sidebar footer */}
        <ul className="border-t border-[var(--aws-border-subtle)] pt-2.5 flex flex-col gap-0.5">
          {FOOTER_LINKS.map((item) => (
            <li key={item.label}>
              <Link
                href={item.href}
                onClick={onNavigate}
                className="flex items-center gap-1.5 px-1.5 py-1 text-[12px] whitespace-nowrap text-[var(--aws-text-primary)] hover:text-[var(--aws-primary)]"
              >
                <span>{item.label}</span>
                {item.externalIndicator ? (
                  <ExternalLink
                    className="h-3 w-3 shrink-0 text-[var(--aws-text-muted)]"
                    aria-hidden="true"
                  />
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-4 border-t border-[var(--aws-border-subtle)] px-1.5 pt-2.5 font-mono-tech text-[11px] text-[var(--aws-text-muted)]">
        Route 53 Sandbox · v1.0
      </div>
    </div>
  );
}

export function Route53Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  const zoneMatch = /^\/hosted-zones\/([^/]+)/.exec(pathname);
  const activeZoneId = zoneMatch?.[1];

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Route 53 navigation"
        className={cn(
          "hidden md:flex shrink-0 flex-col border-r border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] transition-[width] duration-150",
          collapsed ? "w-11" : "w-60"
        )}
      >
        <div className="flex h-12 shrink-0 items-center justify-between px-4">
          {!collapsed ? (
            <span className="text-[17px] font-bold tracking-tight text-[var(--aws-text-primary)]">
              Route 53
            </span>
          ) : null}
          <button
            type="button"
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            onClick={() => setCollapsed((prev) => !prev)}
            className="cursor-pointer rounded p-1 text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)] hover:text-[var(--aws-text-primary)]"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {!collapsed ? (
          <SidebarLinks pathname={pathname} activeZoneId={activeZoneId} />
        ) : null}
      </aside>

      {/* Mobile slide-over navigation */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside
            aria-label="Route 53 mobile navigation"
            className="relative z-50 flex w-64 flex-col border-r border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] shadow-xl"
          >
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--aws-border-subtle)] px-4">
              <span className="text-[17px] font-bold tracking-tight text-[var(--aws-text-primary)]">
                Route 53
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={onCloseMobile}
                className="cursor-pointer rounded p-1 text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <SidebarLinks
              pathname={pathname}
              activeZoneId={activeZoneId}
              onNavigate={onCloseMobile}
            />
          </aside>
        </div>
      ) : null}
    </>
  );
}
