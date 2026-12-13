import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { LoginForm } from "@/features/auth/LoginForm";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function renderLoginForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LoginForm />
    </QueryClientProvider>
  );
}

describe("LoginForm", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("toggles IAM/Root fields, validates Account ID, and toggles password visibility", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          sandbox_account: { account_id: "123456789012", account_alias: "acme-prod-dns" },
          demo_credentials: [],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      )
    );

    renderLoginForm();

    expect(screen.getByLabelText(/Account ID or alias/i)).toBeInTheDocument();

    // Password visibility toggle via Show Password checkbox
    const pwdInput = screen.getByLabelText(/^Password/i);
    expect(pwdInput).toHaveAttribute("type", "password");
    const showPwdCheckbox = screen.getByLabelText(/Show Password/i);
    expect(showPwdCheckbox).not.toBeChecked();
    fireEvent.click(showPwdCheckbox);
    expect(pwdInput).toHaveAttribute("type", "text");
    expect(showPwdCheckbox).toBeChecked();

    // Invalid numeric account ID
    fireEvent.change(screen.getByLabelText(/Account ID or alias/i), {
      target: { value: "12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      screen.getByText("Numeric AWS Account ID must be exactly 12 digits.")
    ).toBeInTheDocument();

    // Switch to Root user hides Account ID input
    fireEvent.click(screen.getByRole("button", { name: /Sign in using root user email/i }));
    expect(screen.queryByLabelText(/Account ID or alias/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Root user email address/i)).toBeInTheDocument();
  });

  it("populates IAM and Root demo credentials from mock-context", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          sandbox_account: { account_id: "123456789012", account_alias: "acme-prod-dns" },
          demo_credentials: [
            {
              principal_type: "IAM_USER",
              account_identifier: "acme-prod-dns",
              username: "dns-admin",
              password: "DemoUserPass!",
            },
            {
              principal_type: "ROOT",
              email: "root@acme-cloud.io",
              password: "DemoRootPass!",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    renderLoginForm();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Fill IAM demo credentials/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Fill IAM demo credentials/i }));
    expect(screen.getByLabelText(/Account ID or alias/i)).toHaveValue("acme-prod-dns");
    expect(screen.getByLabelText(/IAM username/i)).toHaveValue("dns-admin");
    expect(screen.getByLabelText(/^Password/i)).toHaveValue("DemoUserPass!");

    fireEvent.click(screen.getByRole("button", { name: /Sign in using root user email/i }));
    fireEvent.click(screen.getByRole("button", { name: /Fill Root demo credentials/i }));
    expect(screen.getByLabelText(/Root user email address/i)).toHaveValue("root@acme-cloud.io");
    expect(screen.getByLabelText(/^Password/i)).toHaveValue("DemoRootPass!");
  });
});
