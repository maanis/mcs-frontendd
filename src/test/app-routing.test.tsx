import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { App } from "@/App";
import { ClaimsTable } from "@/components/mcs-ui";
import { requiredApprovalCount, DEFAULT_LIMITS, createSeedClaims } from "@/lib/mcs-model";

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("App routing", () => {
  it("renders the home page at /", () => {
    renderAt("/");
    expect(screen.getByText(/Motor claims and approvals, in one workspace/i)).toBeInTheDocument();
  });

  it("renders the login page at /login", () => {
    renderAt("/login");
    expect(screen.getByRole("heading", { name: /sign in/i })).toBeInTheDocument();
  });

  it("renders the signup page at /signup", () => {
    renderAt("/signup");
    expect(screen.getByRole("heading", { name: /create your account/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toBeInTheDocument();
    expect(screen.getByLabelText("Mobile number")).toBeInTheDocument();
    expect(screen.getByLabelText("City")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("shows the not-found page for unknown routes", () => {
    renderAt("/does-not-exist");
    expect(screen.getByText("Page not found")).toBeInTheDocument();
  });
});

describe("approval routing", () => {
  it("shows card actions and links claim details directly to the claim page", () => {
    const [claim] = createSeedClaims();
    if (!claim) throw new Error("Expected a seeded claim");
    const onApprove = vi.fn();
    const onReject = vi.fn();

    render(
      <MemoryRouter>
        <ClaimsTable claims={[claim]} onApprove={onApprove} onReject={onReject} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "View details" })).toHaveAttribute(
      "href",
      `/claims/${claim.id}`,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    expect(onApprove).toHaveBeenCalledWith(claim);
    expect(onReject).toHaveBeenCalledWith(claim);
  });

  it("maps amounts to approval levels", () => {
    expect(requiredApprovalCount(10_000, DEFAULT_LIMITS)).toBe(1);
    expect(requiredApprovalCount(40_000, DEFAULT_LIMITS)).toBe(2);
    expect(requiredApprovalCount(90_000, DEFAULT_LIMITS)).toBe(3);
  });

  it("seeds 15 claims", () => {
    expect(createSeedClaims()).toHaveLength(15);
  });
});
