import { it, vi, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../src/App";
const state = vi.hoisted(() => ({
  isLoaded: false,
  isSignedIn: false,
  sessionId: "session",
  getToken: async () => "fixture",
}));
vi.mock("@clerk/react", () => ({
  useAuth: () => state,
  SignIn: ({ forceRedirectUrl }: { forceRedirectUrl: string }) => (
    <div>Sign in {forceRedirectUrl}</div>
  ),
  SignUp: () => <div>Register</div>,
  UserButton: () => (
    <button
      onClick={() => {
        state.isSignedIn = false;
      }}
    >
      Sign out
    </button>
  ),
}));
const view = (path = "/agreements") => (
  <MemoryRouter initialEntries={[path]}>
    <App />
  </MemoryRouter>
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  state.isSignedIn = false;
  state.isLoaded = false;
});
it("waits for Clerk", () => {
  render(view());
  screen.getByText(/Checking session/);
});
it("protects deep links", async () => {
  state.isLoaded = true;
  render(view());
  await screen.findByText("Sign in /agreements");
  expect(screen.queryByText("Agreement register")).toBeNull();
});
it("routes to Clerk registration", async () => {
  state.isLoaded = true;
  render(view("/sign-up"));
  await screen.findByText("Register");
});
it.each(["READ_ONLY", "ADMIN"])(
  "gates navigation and clears protected UI on sign-out for %s",
  async (role) => {
    state.isLoaded = state.isSignedIn = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string) =>
        Response.json(
          path.endsWith("auth/me")
            ? {
                id: "a",
                clerk_user_id: "user_a",
                role,
                email: "a@example.test",
                full_name: "Demo",
                is_active: true,
              }
            : { items: [], total: 0 },
        ),
      ),
    );
    const ui = render(view());
    await screen.findByText("Agreement register");
    expect(!!screen.queryByText("Access")).toBe(role === "ADMIN");
    expect(!!screen.queryByText("New agreement")).toBe(role === "ADMIN");
    fireEvent.click(screen.getByText("Sign out"));
    ui.rerender(view());
    await screen.findByText("Sign in /agreements");
  },
);
