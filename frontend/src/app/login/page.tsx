import { LoginExperience } from "@/features/auth/LoginExperience";
import { LoginTopBar } from "@/features/auth/LoginTopBar";

export default function LoginPage() {
  return (
    <div className="bg-aws-cubes flex min-h-screen flex-col overflow-x-clip">
      {/* Top utility bar aligned to full top-right corner like AWS Sign-In */}
      <header className="w-full">
        <LoginTopBar />

        {/* Centered AWS logo matching https://eu-north-1.signin.aws.amazon.com/ */}
        <div className="mt-1 mb-4 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/aws-logo.png"
            alt="Amazon Web Services"
            width={204}
            height={118}
            className="h-[118px] w-auto select-none brightness-[1.08] contrast-[1.08] mix-blend-multiply"
          />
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
