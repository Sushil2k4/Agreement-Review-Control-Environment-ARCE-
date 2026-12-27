import { it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { validateFile } from "../src/Drop";
import { Seal } from "../src/Seal";
import { Modal } from "../src/ui";
import { ThemeButton, applyTheme } from "../src/theme";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it.each([
  ["paper.txt", 1, ""],
  ["a.Pdf", 1, ""],
  ["b.doc", 1, "PDF"],
  ["zero.pdf", 0, "empty"],
  ["large.txt", 5242881, "limit"],
] as const)("validates %s before uploading", (name, size, expected) => {
  const value = validateFile({ name, size } as File);
  if (expected) expect(value).toContain(expected);
  else expect(value).toBe("");
});
it("uses the static seal when motion is reduced", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const { container } = render(<Seal />);
  expect(container.querySelector(".replica")).toBeTruthy();
  expect(container.querySelector('[aria-hidden="true"]')).toBeTruthy();
});
it("retains the selected appearance without storing session state", () => {
  const setItem = vi.fn();
  vi.stubGlobal("localStorage", { setItem });
  applyTheme("dark");
  render(<ThemeButton />);
  fireEvent.click(screen.getByLabelText("Switch to light"));
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(setItem).toHaveBeenCalledWith("arce-appearance", "light");
});
it("dispatches cancellation from a modal without submitting", () => {
  const close = vi.fn();
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  render(
    <Modal title="Confirm" close={close}>
      Content
    </Modal>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Close", hidden: true }));
  expect(close).toHaveBeenCalledOnce();
});
