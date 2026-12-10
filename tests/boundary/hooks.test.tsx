import { act, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ErrorBanner, StatusBadge, useRun } from "@/boundary/hooks";

describe("StatusBadge", () => {
  it("shows the status with underscores replaced by spaces", () => {
    render(<StatusBadge status="in_progress" />);
    expect(screen.getByText("in progress")).toBeInTheDocument();
  });
  it("adds a status-specific class for styling", () => {
    render(<StatusBadge status="published" />);
    expect(screen.getByText("published")).toHaveClass("badge", "badge-published");
  });
});

describe("ErrorBanner", () => {
  it("renders nothing when there is no error", () => {
    const { container } = render(<ErrorBanner error={null} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("shows the message as an alert", () => {
    render(<ErrorBanner error="Something broke" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Something broke");
  });
});

describe("useRun", () => {
  it("starts without an error and stays that way when the call succeeds", () => {
    const { result } = renderHook(() => useRun());
    let ran = false;
    act(() => result.current.run(() => { ran = true; }));
    expect(ran).toBe(true);
    expect(result.current.error).toBeNull();
  });
  it("captures the message of a thrown Error", () => {
    const { result } = renderHook(() => useRun());
    act(() => result.current.run(() => { throw new Error("Cannot delete"); }));
    expect(result.current.error).toBe("Cannot delete");
  });
  it("converts a thrown non-Error value to text", () => {
    const { result } = renderHook(() => useRun());
    act(() => result.current.run(() => { throw "plain string"; }));
    expect(result.current.error).toBe("plain string");
  });
  it("clears an earlier error after a successful call", () => {
    const { result } = renderHook(() => useRun());
    act(() => result.current.run(() => { throw new Error("first"); }));
    act(() => result.current.run(() => {}));
    expect(result.current.error).toBeNull();
  });
});
