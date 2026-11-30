import { describe, expect, test, vi } from "vitest";
import { revealMatrixResult, scheduleMatrixHandoffReveal } from "./matrix-reveal";

describe("revealMatrixResult", () => {
  test("scrolls the result into view and moves focus without a second scroll", () => {
    const target = { scrollIntoView: vi.fn(), focus: vi.fn() };

    revealMatrixResult(target, false);

    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    expect(target.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  test("respects reduced motion and tolerates a result that is not mounted", () => {
    const target = { scrollIntoView: vi.fn(), focus: vi.fn() };

    revealMatrixResult(target, true);
    revealMatrixResult(null, false);

    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
  });

  test("waits for the navigation scroll to finish before revealing a handed-off result", () => {
    const target = { scrollIntoView: vi.fn(), focus: vi.fn() };
    const frames: FrameRequestCallback[] = [];
    const request = vi.fn((callback: FrameRequestCallback) => frames.push(callback) && frames.length);
    const cancel = vi.fn();

    scheduleMatrixHandoffReveal(target, true, request, cancel);
    expect(frames).toHaveLength(1);
    frames.shift()!(0);
    expect(target.scrollIntoView).not.toHaveBeenCalled();
    frames.shift()!(0);
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });

    scheduleMatrixHandoffReveal(target, true, request, cancel)();
    expect(cancel).toHaveBeenCalled();
  });
});
