"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Database, Terminal } from "lucide-react";
import { AwsTopNav } from "@/components/layout/AwsTopNav";
import { Route53Sidebar } from "@/components/layout/Route53Sidebar";
import { Flashbar } from "@/components/ui/Flashbar";

export function ConsoleShell({ children }: { children: ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--aws-canvas-bg)]">
      <AwsTopNav onToggleMobileNav={() => setMobileNavOpen((prev) => !prev)} />
      <div className="flex min-w-0 flex-1">
        <Route53Sidebar
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-[1600px]">
            <Flashbar />
            {children}
          </div>
        </main>
      </div>
      <footer className="flex h-8 shrink-0 items-center justify-between border-t border-[var(--aws-nav-border)] bg-[var(--aws-nav-bg)] px-4 text-[11px] text-[#cbd5e1]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <Terminal className="h-3 w-3 text-[#94a3b8]" aria-hidden="true" />
            <span>Local SQLite Console</span>
          </span>
          <Link href="/dashboard" className="hidden sm:inline hover:text-white hover:underline">
            Dashboard
          </Link>
          <Link href="/hosted-zones" className="hidden sm:inline hover:text-white hover:underline">
            Hosted zones
          </Link>
        </div>
        <div className="flex items-center gap-3 text-[#94a3b8]">
          <span className="inline-flex items-center gap-1">
            <Database className="h-3 w-3 text-[#2ea043]" aria-hidden="true" />
            <span>Route 53 Sandbox</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
