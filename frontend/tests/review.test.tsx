import { it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Decision } from "../src/Decision";
import { State, Badge } from "../src/shared";
import { request, issue, type Issue } from "../src/api";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const f: Issue = {
  id: "id",
  status: "PENDING",
  category: "Termination",
  method: "RULE",
  severity: "High",
  description: "Notice",
  policy_ref: "A",
  expected: "30 days",
  observed: null,
  clause_id: null,
  evidence: "All",
  contract_id: "id",
};
it("renders loading and failure", () => {
  const view = render(<State query={{ error: null }}>{() => null}</State>);
  expect(screen.getByRole("status").textContent).toMatch(/Loading/);
  view.rerender(
    <State query={{ error: new Error("Unavailable") }}>{() => null}</State>,
  );
  expect(screen.getByRole("alert").textContent).toBe("Unavailable");
});
it("shows the finding status", () => {
  render(<Badge value="IN_REVIEW" />);
  screen.getByText("in review");
});
it.each(["REJECTED", "OVERRIDDEN"])("requires a reason for %s", (status) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Decision f={f} />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Reviewer ID"), {
    target: { value: "A" },
  });
  fireEvent.change(screen.getByLabelText("Decision"), {
    target: { value: status },
  });
  fireEvent.change(screen.getByLabelText(/Justification/), {
    target: { value: "  " },
  });
  fireEvent.click(screen.getByRole("button"));
  expect(screen.getByRole("alert").textContent).toMatch(/justification/);
});
it("propagates server errors", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ detail: "Conflict" }), { status: 409 }),
      ),
  );
  await expect(request("findings/id", issue)).rejects.toThrow("Conflict");
});
