"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { AlertCircle, Info, Loader2 } from "lucide-react";
import { apiClient, ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import type { AuthSessionResponse, LoginPayload, PrincipalType } from "@/types/auth";

interface DemoCredentialHint {
  principal_type: PrincipalType;
  account_identifier?: string;
  username?: string;
  email?: string;
  password: string;
}

interface MockContextResponse {
  sandbox_account: {
    account_id: string;
    account_alias: string;
  };
  demo_credentials: DemoCredentialHint[];
}

export interface LoginFormProps {
  externalFillRequest?: { type: PrincipalType; nonce: number } | null;
}

const ACCOUNT_ALIAS_RE = /^[a-z0-9][a-z0-9-]{1,62}$/i;
const ACCOUNT_DIGITS_RE = /^\d+$/;

export function LoginForm({ externalFillRequest }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const accountIdFieldId = useId();
  const usernameFieldId = useId();
  const passwordFieldId = useId();
  const rememberAccountId = useId();
  const showPasswordId = useId();

  const [principalType, setPrincipalType] = useState<PrincipalType>("IAM_USER");
  const [accountIdentifier, setAccountIdentifier] = useState("");
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberAccount, setRememberAccount] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [demoHelperOpen, setDemoHelperOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    accountIdentifier?: string;
    usernameOrEmail?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const { data: mockContext } = useQuery({
    queryKey: ["auth-mock-context"],
    queryFn: ({ signal }) =>
      apiClient.get<MockContextResponse>("/auth/mock-context", undefined, signal),
    staleTime: 5 * 60_000,
  });

  const loginMutation = useMutation({
    mutationFn: (payload: LoginPayload) =>
      apiClient.post<AuthSessionResponse>("/auth/login", payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth-me"] });
      const next = searchParams.get("next");
      const target =
        next && next.startsWith("/") && !next.startsWith("//") ? next : "/hosted-zones";
      router.replace(target);
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError("Unable to reach authentication service.");
      }
    },
  });

  const fillDemo = (hint: DemoCredentialHint) => {
    setFormError(null);
    setFieldErrors({});
    setPrincipalType(hint.principal_type);
    if (hint.principal_type === "IAM_USER") {
      setAccountIdentifier(hint.account_identifier ?? "");
      setUsernameOrEmail(hint.username ?? "");
    } else {
      setAccountIdentifier("");
      setUsernameOrEmail(hint.email ?? "");
    }
    setPassword(hint.password);
  };

  const iamDemo = mockContext?.demo_credentials.find((c) => c.principal_type === "IAM_USER");
  const rootDemo = mockContext?.demo_credentials.find((c) => c.principal_type === "ROOT");

  useEffect(() => {
    if (!externalFillRequest) return;
    const targetDemo = externalFillRequest.type === "IAM_USER" ? iamDemo : rootDemo;
    if (targetDemo) {
      fillDemo(targetDemo);
    }
  }, [externalFillRequest, iamDemo, rootDemo]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginMutation.isPending) return;
    setFormError(null);

    const nextErrors: typeof fieldErrors = {};
    const trimmedAccount = accountIdentifier.trim();
    const trimmedUser = usernameOrEmail.trim();

    if (principalType === "IAM_USER") {
      if (!trimmedAccount) {
        nextErrors.accountIdentifier = "Enter a 12-digit AWS Account ID or account alias.";
      } else if (ACCOUNT_DIGITS_RE.test(trimmedAccount)) {
        if (trimmedAccount.length !== 12) {
          nextErrors.accountIdentifier = "Numeric AWS Account ID must be exactly 12 digits.";
        }
      } else if (!ACCOUNT_ALIAS_RE.test(trimmedAccount)) {
        nextErrors.accountIdentifier =
          "Account alias may contain letters, numbers, and hyphens only.";
      }
    }

    if (!trimmedUser) {
      nextErrors.usernameOrEmail =
        principalType === "IAM_USER"
          ? "Enter your IAM username."
          : "Enter the Root user email address.";
    }

    if (!password) {
      nextErrors.password = "Enter your password.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    loginMutation.mutate({
      principal_type: principalType,
      account_identifier: principalType === "IAM_USER" ? trimmedAccount : undefined,
      username_or_email: trimmedUser,
      password,
    });
  };

  const switchPrincipal = (nextType: PrincipalType) => {
    setPrincipalType(nextType);
    setFieldErrors({});
    setFormError(null);
  };

  return (
    <div className="flex w-full max-w-[340px] flex-col gap-3">
      <div className="rounded-[16px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-5 shadow-[0_1px_8px_rgba(0,7,22,0.08)]">
        <div className="mb-4 flex items-center gap-1.5">
          <h2 className="text-[20px] font-bold tracking-tight text-[var(--aws-text-primary)]">
            {principalType === "IAM_USER" ? "IAM user sign in" : "Root user sign in"}
          </h2>
          <button
            type="button"
            aria-label="About sandbox sign in"
            aria-expanded={infoOpen}
            onClick={() => setInfoOpen((prev) => !prev)}
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[var(--aws-primary)] hover:bg-[var(--aws-status-info-bg)] focus-visible:outline-2 focus-visible:outline-[var(--aws-primary)]"
          >
            <Info className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {infoOpen ? (
          <div className="mb-3 rounded-[8px] border border-[var(--aws-primary)] bg-[var(--aws-status-info-bg)] px-3 py-2 text-[12px] text-[var(--aws-text-secondary)]">
            {principalType === "IAM_USER"
              ? "Sign in with your local sandbox Account ID or alias (acme-prod-dns) and IAM username."
              : "Sign in as the local sandbox account owner using the seeded Root email address."}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[8px] border border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] px-3 py-2 text-[12px] text-[var(--aws-text-primary)]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-danger)]"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Authentication failed</p>
                <p className="text-[var(--aws-text-secondary)]">{formError}</p>
              </div>
            </div>
          ) : null}

          {principalType === "IAM_USER" ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor={accountIdFieldId}
                  className="text-[13px] font-bold text-[var(--aws-text-primary)]"
                >
                  Account ID or alias
                </label>
                <button
                  type="button"
                  onClick={() => setDemoHelperOpen((prev) => !prev)}
                  className="cursor-pointer text-[12px] text-[var(--aws-primary)] underline decoration-dotted underline-offset-2 hover:text-[var(--aws-primary-hover)]"
                >
                  (Don&apos;t have?)
                </button>
              </div>
              <input
                id={accountIdFieldId}
                type="text"
                value={accountIdentifier}
                onChange={(e) => {
                  setAccountIdentifier(e.target.value);
                  if (fieldErrors.accountIdentifier) {
                    setFieldErrors((prev) => ({ ...prev, accountIdentifier: undefined }));
                  }
                }}
                aria-invalid={fieldErrors.accountIdentifier ? true : undefined}
                autoFocus
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                className={cn(
                  "h-8 w-full rounded-[8px] border bg-[var(--aws-surface-bg)] px-2.5 text-[13px] text-[var(--aws-text-primary)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--aws-primary)]",
                  fieldErrors.accountIdentifier
                    ? "border-[var(--aws-status-danger)]"
                    : "border-[#7d8998] focus:border-[var(--aws-primary)] dark:border-[var(--aws-border-input)]"
                )}
              />
              {fieldErrors.accountIdentifier ? (
                <p role="alert" className="text-[12px] font-medium text-[var(--aws-status-danger)]">
                  {fieldErrors.accountIdentifier}
                </p>
              ) : null}

              <label
                htmlFor={rememberAccountId}
                className="mt-1 inline-flex cursor-pointer items-center gap-2 text-[13px] text-[var(--aws-text-primary)]"
              >
                <input
                  id={rememberAccountId}
                  type="checkbox"
                  checked={rememberAccount}
                  onChange={(e) => setRememberAccount(e.target.checked)}
                  className="h-4 w-4 cursor-pointer rounded-[3px] border-[#7d8998] accent-[var(--aws-primary)]"
                />
                <span>Remember this account</span>
              </label>
            </div>
          ) : null}

          <div className="flex flex-col gap-1">
            <label
              htmlFor={usernameFieldId}
              className="text-[13px] font-bold text-[var(--aws-text-primary)]"
            >
              {principalType === "IAM_USER" ? "IAM username" : "Root user email address"}
            </label>
            <input
              id={usernameFieldId}
              type={principalType === "ROOT" ? "email" : "text"}
              value={usernameOrEmail}
              onChange={(e) => {
                setUsernameOrEmail(e.target.value);
                if (fieldErrors.usernameOrEmail) {
                  setFieldErrors((prev) => ({ ...prev, usernameOrEmail: undefined }));
                }
              }}
              aria-invalid={fieldErrors.usernameOrEmail ? true : undefined}
              placeholder={principalType === "ROOT" ? "root@acme-cloud.io" : undefined}
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              className={cn(
                "h-8 w-full rounded-[8px] border bg-[var(--aws-surface-bg)] px-2.5 text-[13px] text-[var(--aws-text-primary)] placeholder:text-[var(--aws-text-muted)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--aws-primary)]",
                fieldErrors.usernameOrEmail
                  ? "border-[var(--aws-status-danger)]"
                  : "border-[#7d8998] focus:border-[var(--aws-primary)] dark:border-[var(--aws-border-input)]"
              )}
            />
            {fieldErrors.usernameOrEmail ? (
              <p role="alert" className="text-[12px] font-medium text-[var(--aws-status-danger)]">
                {fieldErrors.usernameOrEmail}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={passwordFieldId}
              className="text-[13px] font-bold text-[var(--aws-text-primary)]"
            >
              Password
            </label>
            <input
              id={passwordFieldId}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              aria-invalid={fieldErrors.password ? true : undefined}
              autoComplete="current-password"
              required
              className={cn(
                "h-8 w-full rounded-[8px] border bg-[var(--aws-surface-bg)] px-2.5 text-[13px] text-[var(--aws-text-primary)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--aws-primary)]",
                fieldErrors.password
                  ? "border-[var(--aws-status-danger)]"
                  : "border-[#7d8998] focus:border-[var(--aws-primary)] dark:border-[var(--aws-border-input)]"
              )}
            />
            {fieldErrors.password ? (
              <p role="alert" className="text-[12px] font-medium text-[var(--aws-status-danger)]">
                {fieldErrors.password}
              </p>
            ) : null}

            <div className="mt-0.5 flex items-center justify-between gap-2">
              <label
                htmlFor={showPasswordId}
                className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-[var(--aws-text-primary)]"
              >
                <input
                  id={showPasswordId}
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="h-4 w-4 cursor-pointer rounded-[3px] border-[#7d8998] accent-[var(--aws-primary)]"
                />
                <span>Show Password</span>
              </label>
              <button
                type="button"
                onClick={() => setDemoHelperOpen((prev) => !prev)}
                className="cursor-pointer text-[13px] text-[var(--aws-primary)] underline decoration-dotted underline-offset-2 hover:text-[var(--aws-primary-hover)]"
              >
                Having trouble?
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="mt-1 inline-flex h-[34px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#ff9900] px-4 text-[13px] font-bold text-[#000716] transition-colors hover:bg-[#ec7211] active:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-primary)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loginMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Signing in…</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => switchPrincipal(principalType === "IAM_USER" ? "ROOT" : "IAM_USER")}
            className="inline-flex h-[34px] w-full cursor-pointer items-center justify-center rounded-full border-[1.5px] border-[#0972d3] bg-transparent px-4 text-[13px] font-bold text-[#0972d3] transition-colors hover:bg-[#f2f8fd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-primary)] dark:border-[#539fe5] dark:text-[#539fe5] dark:hover:bg-[#15283d]"
          >
            {principalType === "IAM_USER"
              ? "Sign in using root user email"
              : "Sign in using IAM user"}
          </button>

          {mockContext?.demo_credentials?.length ? (
            <div className="pt-0.5 text-center">
              <button
                type="button"
                onClick={() => {
                  const preferred = principalType === "IAM_USER" ? iamDemo : rootDemo;
                  if (preferred) fillDemo(preferred);
                }}
                className="cursor-pointer text-[13px] font-bold text-[#0972d3] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-primary)] dark:text-[#539fe5]"
              >
                {principalType === "IAM_USER"
                  ? "Fill IAM demo credentials"
                  : "Fill Root demo credentials"}
              </button>
            </div>
          ) : null}

          {demoHelperOpen && mockContext?.demo_credentials?.length ? (
            <div className="rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] p-3 text-[12px]">
              <p className="font-semibold text-[var(--aws-text-primary)]">
                Sandbox demo credentials
              </p>
              <p className="mt-0.5 text-[var(--aws-text-secondary)]">
                Account alias:{" "}
                <span className="font-mono-tech font-medium">
                  {mockContext.sandbox_account.account_alias}
                </span>{" "}
                ({mockContext.sandbox_account.account_id})
              </p>
              <div className="mt-2 flex flex-col gap-1.5">
                {iamDemo ? (
                  <button
                    type="button"
                    onClick={() => fillDemo(iamDemo)}
                    className="w-full cursor-pointer rounded-[6px] border border-[var(--aws-primary)] bg-[var(--aws-surface-bg)] px-2.5 py-1.5 text-left font-semibold text-[var(--aws-primary)] hover:bg-[var(--aws-status-info-bg)]"
                  >
                    Fill IAM credentials (Recommended)
                  </button>
                ) : null}
                {rootDemo ? (
                  <button
                    type="button"
                    onClick={() => fillDemo(rootDemo)}
                    className="w-full cursor-pointer rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] px-2.5 py-1.5 text-left font-semibold text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-hover)]"
                  >
                    Fill Root credentials (Admin)
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </form>
      </div>

      <p className="px-1 text-[12px] leading-snug text-[var(--aws-text-secondary)]">
        By continuing, you use the local <span className="font-medium">Route 53 Sandbox</span>{" "}
        environment. Sessions, hosted zones, and DNS records are stored locally in SQLite for
        testing only.
      </p>
    </div>
  );
}
