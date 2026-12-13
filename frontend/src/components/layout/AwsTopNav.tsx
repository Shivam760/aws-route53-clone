"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Check,
  ChevronDown,
  Globe,
  Grid3x3,
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  TerminalSquare,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { useTheme } from "@/hooks/useTheme";

export function AwsTopNav({
  onToggleMobileNav,
}: {
  onToggleMobileNav: () => void;
}) {
  const router = useRouter();
  const { user, account, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [servicesMenuOpen, setServicesMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [globalOpen, setGlobalOpen] = useState(false);
  const [shellOpen, setShellOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const navRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const closeAllMenus = () => {
    setAccountMenuOpen(false);
    setServicesMenuOpen(false);
    setHelpOpen(false);
    setGlobalOpen(false);
    setShellOpen(false);
    setSettingsOpen(false);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAllMenus();
      } else if (e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    const handlePointerDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        closeAllMenus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = globalQuery.trim();
    if (!trimmed) {
      router.push("/hosted-zones");
      return;
    }
    router.push(`/hosted-zones?search=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header
      ref={navRef}
      className="relative z-30 flex h-[52px] shrink-0 items-center justify-between border-b border-[var(--aws-nav-border)] bg-[var(--aws-nav-bg)] px-3 sm:px-5 text-[13px] text-white"
    >
      <div className="flex items-center gap-2.5 sm:gap-3.5">
        <button
          type="button"
          aria-label="Toggle navigation menu"
          onClick={onToggleMobileNav}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#cbd5e1] hover:bg-white/10 hover:text-white md:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <Link
          href="/dashboard"
          aria-label="Route 53 Dashboard"
          className="inline-flex flex-col items-center justify-center px-1 hover:opacity-90"
        >
          <span className="text-[16px] font-extrabold leading-none tracking-tight text-white">
            aws
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 38 10"
            className="mt-0.5 h-2 w-8"
            fill="none"
          >
            <path
              d="M2 2.5 Q 19 9.5 34 3"
              stroke="#ff9900"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M31 1.5 L35.5 3 L32.5 6.5"
              stroke="#ff9900"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>

        <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-[#2a3441]" />

        <div className="relative">
          <button
            type="button"
            aria-expanded={servicesMenuOpen}
            onClick={() => {
              setServicesMenuOpen((prev) => !prev);
              setAccountMenuOpen(false);
            }}
            className="hidden md:flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-[13px] font-semibold text-white hover:bg-white/10"
          >
            <Grid3x3 className="h-4 w-4 text-[#cbd5e1]" aria-hidden="true" />
            <span>Services</span>
          </button>

          {servicesMenuOpen ? (
            <div className="absolute top-9 left-0 z-40 w-64 rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-2 text-[var(--aws-text-primary)] shadow-lg">
              <p className="px-2 py-1 text-[11px] font-semibold text-[var(--aws-text-muted)]">
                Networking &amp; Content Delivery
              </p>
              <Link
                href="/hosted-zones"
                onClick={() => setServicesMenuOpen(false)}
                className="flex items-center justify-between rounded px-2 py-1.5 text-[13px] font-semibold text-[var(--aws-primary)] hover:bg-[var(--aws-surface-hover)]"
              >
                <span>Route 53</span>
                <span className="text-[11px] text-[var(--aws-text-muted)]">Active</span>
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setServicesMenuOpen(false)}
                className="block rounded px-2 py-1.5 text-[13px] text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)]"
              >
                Route 53 Dashboard
              </Link>
              <Link
                href="/resolver"
                onClick={() => setServicesMenuOpen(false)}
                className="block rounded px-2 py-1.5 text-[13px] text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)]"
              >
                Route 53 Resolver
              </Link>
            </div>
          ) : null}
        </div>

        <form onSubmit={handleGlobalSearch} className="relative hidden lg:block w-80 xl:w-[440px]">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            aria-label="Global hosted zone search"
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Search"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-8 w-full rounded-[6px] border border-[#5f6b7a] bg-[#0f141a] pr-14 pl-8 text-[12px] text-white placeholder:italic placeholder:text-[#94a3b8] focus-visible:outline-2 focus-visible:outline-[var(--aws-accent-aws)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono-tech text-[11px] text-[#94a3b8]"
          >
            [Alt+S]
          </span>
        </form>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 text-[12px]">
        <div className="relative hidden sm:block">
          <button
            type="button"
            aria-label="CloudShell sandbox info"
            aria-expanded={shellOpen}
            title="CloudShell (Sandbox)"
            onClick={() => {
              const next = !shellOpen;
              closeAllMenus();
              setShellOpen(next);
            }}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#cbd5e1] hover:bg-white/10 hover:text-white"
          >
            <TerminalSquare className="h-4 w-4" aria-hidden="true" />
          </button>

          {shellOpen ? (
            <div className="absolute top-9 right-0 z-40 w-64 rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-3 text-[12px] text-[var(--aws-text-primary)] shadow-lg">
              <p className="font-bold">Local Sandbox CLI</p>
              <p className="mt-1 text-[var(--aws-text-secondary)]">
                CloudShell is disabled in local sandbox mode. Use the Route 53 web console or
                FastAPI <span className="font-mono-tech">/docs</span>.
              </p>
            </div>
          ) : null}
        </div>

        <Link
          href="/dashboard#notifications"
          aria-label="Notifications"
          title="Notifications"
          className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded text-[#cbd5e1] hover:bg-white/10 hover:text-white"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
        </Link>

        <div className="relative hidden sm:block">
          <button
            type="button"
            aria-label="Sandbox help"
            aria-expanded={helpOpen}
            title="Route 53 Sandbox info"
            onClick={() => {
              const next = !helpOpen;
              closeAllMenus();
              setHelpOpen(next);
            }}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#cbd5e1] hover:bg-white/10 hover:text-white"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>

          {helpOpen ? (
            <div className="absolute top-9 right-0 z-40 w-72 rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-3 text-[12px] text-[var(--aws-text-primary)] shadow-lg">
              <p className="font-bold">Route 53 Sandbox</p>
              <p className="mt-1 text-[var(--aws-text-secondary)]">
                Local AWS Route 53 management clone backed by SQLite. Supports 9 DNS record types,
                BIND import/export, and JSON snapshots without calling live AWS APIs.
              </p>
            </div>
          ) : null}
        </div>

        <div className="relative">
          <button
            type="button"
            aria-label="Console settings"
            aria-expanded={settingsOpen}
            title="Settings"
            onClick={() => {
              const next = !settingsOpen;
              closeAllMenus();
              setSettingsOpen(next);
            }}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#cbd5e1] hover:bg-white/10 hover:text-white"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>

          {settingsOpen ? (
            <div className="absolute top-9 right-0 z-40 w-60 rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-2 text-[12px] text-[var(--aws-text-primary)] shadow-lg">
              <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--aws-text-muted)]">
                Visual mode
              </p>
              <button
                type="button"
                onClick={() => {
                  if (theme !== "light") toggleTheme();
                  setSettingsOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded px-2 py-1.5 text-left hover:bg-[var(--aws-surface-alt)]"
              >
                <span className="flex items-center gap-2">
                  <Sun className="h-3.5 w-3.5 text-[var(--aws-accent-aws)]" aria-hidden="true" />
                  <span>Light mode</span>
                </span>
                {theme === "light" ? (
                  <Check className="h-3.5 w-3.5 text-[var(--aws-primary)]" aria-hidden="true" />
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (theme !== "dark") toggleTheme();
                  setSettingsOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded px-2 py-1.5 text-left hover:bg-[var(--aws-surface-alt)]"
              >
                <span className="flex items-center gap-2">
                  <Moon className="h-3.5 w-3.5 text-[var(--aws-primary)]" aria-hidden="true" />
                  <span>Dark mode</span>
                </span>
                {theme === "dark" ? (
                  <Check className="h-3.5 w-3.5 text-[var(--aws-primary)]" aria-hidden="true" />
                ) : null}
              </button>
              <div className="my-1.5 border-t border-[var(--aws-border-subtle)]" />
              <Link
                href="/hosted-zones"
                onClick={() => setSettingsOpen(false)}
                className="block rounded px-2 py-1.5 text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)] hover:text-[var(--aws-text-primary)]"
              >
                Hosted zones
              </Link>
            </div>
          ) : null}
        </div>

        <div className="relative border-l border-white/15 pl-2">
          <button
            type="button"
            aria-expanded={globalOpen}
            onClick={() => {
              const next = !globalOpen;
              closeAllMenus();
              setGlobalOpen(next);
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-[#e2e8f0] hover:bg-white/10"
          >
            <Globe className="h-3.5 w-3.5 text-[#94a3b8]" aria-hidden="true" />
            <span className="font-semibold">Global</span>
            <ChevronDown className="h-3 w-3 text-[#94a3b8]" aria-hidden="true" />
          </button>

          {globalOpen ? (
            <div className="absolute top-9 right-0 z-40 w-64 rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-3 text-[12px] text-[var(--aws-text-primary)] shadow-lg">
              <p className="font-bold">Global service</p>
              <p className="mt-1 text-[var(--aws-text-secondary)]">
                Amazon Route 53 does not require region selection; DNS is a global service.
              </p>
            </div>
          ) : null}
        </div>

        <div className="relative border-l border-white/15 pl-2 sm:pl-4">
          <button
            type="button"
            aria-expanded={accountMenuOpen}
            onClick={() => {
              setAccountMenuOpen((prev) => !prev);
              setServicesMenuOpen(false);
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-[#e2e8f0] hover:bg-white/10"
          >
            <UserCheck className="h-3.5 w-3.5 text-[var(--aws-accent-aws)]" aria-hidden="true" />
            <span className="hidden sm:inline font-mono-tech">
              {user?.username ?? "user"}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#94a3b8]" aria-hidden="true" />
          </button>

          {accountMenuOpen ? (
            <div className="absolute top-9 right-0 z-40 w-80 rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-3 text-[var(--aws-text-primary)] shadow-lg">
              <div className="border-b border-[var(--aws-border-subtle)] pb-2.5">
                <p className="text-[13px] font-bold">{user?.display_name}</p>
                <p className="font-mono-tech mt-0.5 text-[11px] break-all text-[var(--aws-text-secondary)]">
                  {user?.arn}
                </p>
              </div>
              <dl className="mt-2.5 space-y-1.5 text-[12px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--aws-text-muted)]">Account ID</dt>
                  <dd className="font-mono-tech font-medium">{account?.id}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--aws-text-muted)]">Organization</dt>
                  <dd className="font-mono-tech">{account?.organization_id}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--aws-text-muted)]">Role</dt>
                  <dd>{user?.role_label}</dd>
                </div>
              </dl>
              <div className="mt-3 border-t border-[var(--aws-border-subtle)] pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    void logout();
                  }}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] px-3 py-1.5 text-[12px] font-semibold text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-hover)]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
