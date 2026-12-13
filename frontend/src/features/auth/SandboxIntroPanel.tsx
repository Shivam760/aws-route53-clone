import { Database, FileCode2, Globe2, ShieldCheck } from "lucide-react";

const CAPABILITIES = [
  {
    icon: Globe2,
    title: "Hosted Zones",
    detail: "Manage public and private hosted zones with deterministic Route 53-style IDs and nameservers.",
  },
  {
    icon: ShieldCheck,
    title: "Type-Aware DNS Validation",
    detail: "Configure A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, and CAA record sets with RRSet conflict checks.",
  },
  {
    icon: FileCode2,
    title: "BIND Import & Export",
    detail: "Preview and import BIND zone files or export hosted zones as JSON and .zone snapshots.",
  },
  {
    icon: Database,
    title: "Persistent SQLite Storage",
    detail: "Sessions, hosted zones, and DNS records persist locally across page refreshes and server restarts.",
  },
];

export function SandboxIntroPanel() {
  return (
    <section aria-labelledby="sandbox-intro-heading" className="hidden lg:flex flex-col gap-6 pr-4">
      <div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-[4px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--aws-text-secondary)]">
          <span className="h-2 w-2 rounded-full bg-[var(--aws-accent-aws)]" aria-hidden="true" />
          <span>Local Cloud DNS Control Plane</span>
        </div>
        <h1
          id="sandbox-intro-heading"
          className="text-[28px] font-bold tracking-tight text-[var(--aws-text-primary)]"
        >
          Route 53 Sandbox
        </h1>
        <p className="mt-2.5 max-w-lg text-[14px] leading-relaxed text-[var(--aws-text-secondary)]">
          A local-first DNS management console modeled on Amazon Route 53 workflows. Create hosted
          zones, validate record sets, and test zone operations without calling live AWS APIs.
        </p>
      </div>

      {/* CivicFix-inspired live status & DNS hierarchy preview card */}
      <div className="overflow-hidden rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] shadow-[0_1px_3px_rgba(0,7,22,0.06)]">
        <div className="flex items-center justify-between border-b border-[var(--aws-border-subtle)] bg-[var(--aws-surface-alt)] px-4 py-2.5 text-[11px]">
          <span className="font-mono-tech font-semibold uppercase tracking-wider text-[var(--aws-text-secondary)]">
            Example Zone · Sandbox
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] px-2 py-0.5 font-mono-tech text-[11px] font-medium text-[var(--aws-status-success)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--aws-status-success)]" aria-hidden="true" />
            Synced
          </span>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between rounded-[6px] border border-[var(--aws-border-subtle)] bg-[var(--aws-surface-alt)] px-3 py-2.5">
            <div>
              <div className="font-mono-tech text-[13px] font-semibold text-[var(--aws-primary)]">
                acme-cloud.io
              </div>
              <div className="font-mono-tech text-[11px] text-[var(--aws-text-muted)]">
                Z04829103ABC12DEF · Public Hosted Zone
              </div>
            </div>
            <span className="rounded-[4px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] px-2 py-0.5 font-mono-tech text-[11px] text-[var(--aws-text-secondary)]">
              TTL 300s
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between font-mono-tech text-[11px] text-[var(--aws-text-muted)]">
              <span>Local SQLite persistence</span>
              <span className="font-semibold text-[var(--aws-text-primary)]">100%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--aws-surface-alt)]">
              <div className="h-full w-full rounded-full bg-[var(--aws-primary)]" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[6px] border border-[var(--aws-border-subtle)] bg-[var(--aws-surface-alt)] px-2.5 py-2">
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--aws-text-muted)]">
                Record Types
              </div>
              <div className="mt-0.5 font-mono-tech text-[13px] font-semibold text-[var(--aws-text-primary)]">
                9 Supported
              </div>
            </div>
            <div className="rounded-[6px] border border-[var(--aws-border-subtle)] bg-[var(--aws-surface-alt)] px-2.5 py-2">
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--aws-text-muted)]">
                Storage
              </div>
              <div className="mt-0.5 font-mono-tech text-[13px] font-semibold text-[var(--aws-text-primary)]">
                SQLite WAL
              </div>
            </div>
            <div className="rounded-[6px] border border-[var(--aws-border-subtle)] bg-[var(--aws-surface-alt)] px-2.5 py-2">
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--aws-text-muted)]">
                Network
              </div>
              <div className="mt-0.5 font-mono-tech text-[13px] font-semibold text-[var(--aws-text-primary)]">
                Isolated
              </div>
            </div>
          </div>
        </div>
      </div>

      <ul className="space-y-3">
        {CAPABILITIES.map(({ icon: Icon, title, detail }) => (
          <li key={title} className="flex items-start gap-3">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] text-[var(--aws-primary)]">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[13px] font-semibold text-[var(--aws-text-primary)]">{title}</p>
              <p className="text-[12px] text-[var(--aws-text-secondary)]">{detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
