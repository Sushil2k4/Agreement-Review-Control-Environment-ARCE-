import { beforeEach } from "vitest";
import { connectSession } from "../src/api";
beforeEach(() =>
  connectSession(
    async () => "fixture",
    () => {},
  ),
);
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
  version_id: "version",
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

it("locks terminal decisions", () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Decision f={{ ...f, status: "ACCEPTED" }} />
    </QueryClientProvider>,
  );
  expect(screen.queryByRole("button")).toBeNull();
  screen.getByText(/Decision recorded/);
});
it("sends bearer credentials for multipart uploads", async () => {
  const send = vi.fn().mockResolvedValue(new Response(JSON.stringify(f)));
  vi.stubGlobal("fetch", send);
  await request("documents", issue, new FormData());
  expect(send.mock.calls[0][1].headers.Authorization).toBe("Bearer fixture");
});

it.each([401, 403])("distinguishes HTTP %i", async (status) => {
  const expire = vi.fn();
  const disconnect = connectSession(async () => "fixture", expire);
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(null, { status })),
  );
  await expect(request("overview", issue)).rejects.toMatchObject({ status });
  expect(expire).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
  disconnect();
});
