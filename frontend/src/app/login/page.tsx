import { ThemeToggleButton } from "@/components/layout/ThemeToggleButton";
import { LoginExperience } from "@/features/auth/LoginExperience";

export default function LoginPage() {
  return (
    <div className="bg-aws-cubes flex min-h-screen flex-col overflow-x-clip">
      {/* Top utility bar matching AWS Sign-In */}
      <header className="mx-auto flex w-full max-w-[1200px] flex-col px-4 pt-3 sm:px-8">
        <div className="flex items-center justify-end gap-5 text-[13px] font-bold text-[var(--aws-primary)]">
          <span className="hidden sm:inline">Sandbox mode</span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <span>Multi-session disabled</span>
            <span aria-hidden="true" className="text-[10px]">▼</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <span>English</span>
            <span aria-hidden="true" className="text-[10px]">▼</span>
          </span>
          <ThemeToggleButton tone="surface" />
        </div>

        {/* Centered AWS smile mark */}
        <div className="mt-3 mb-6 flex justify-center">
          <div
            aria-label="AWS Route 53 Sandbox"
            className="inline-flex flex-col items-center select-none"
          >
            <span className="text-[42px] font-extrabold leading-[0.92] tracking-tight text-[var(--aws-text-primary)]">
              aws
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 100 20"
              className="mt-0.5 h-[20px] w-[100px]"
              fill="none"
            >
              <path
                d="M5 4 Q 50 19 91 6"
                stroke="#ff9900"
                strokeWidth="3.8"
                strokeLinecap="round"
              />
              <path
                d="M83 2.5 L93.5 6 L87 14.5"
                stroke="#ff9900"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col items-center px-4 pb-8 sm:px-8">
        <LoginExperience />
      </main>

      <footer className="py-5 text-center text-[12px] text-[var(--aws-text-muted)]">
        Route 53 Sandbox · Local SQLite DNS Control Plane · Not affiliated with Amazon Web
        Services, Inc.
      </footer>
    </div>
  );
}
