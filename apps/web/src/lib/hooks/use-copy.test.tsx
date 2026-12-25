// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

import { useCopy } from "./use-copy";

const writeText = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useCopy", () => {
  it("resets the copied state after the timeout", async () => {
    const { result } = renderHook(() => useCopy(1000));

    await act(async () => {
      expect(await result.current.copy("text")).toBe(true);
    });
    expect(result.current.copied).toBe(true);

    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.copied).toBe(false);
  });

  it("restarts the timeout when copying again", async () => {
    const { result } = renderHook(() => useCopy(1000));

    await act(async () => void (await result.current.copy("first")));
    act(() => vi.advanceTimersByTime(800));
    await act(async () => void (await result.current.copy("second")));

    act(() => vi.advanceTimersByTime(800));
    expect(result.current.copied).toBe(true);

    act(() => vi.advanceTimersByTime(200));
    expect(result.current.copied).toBe(false);
  });

  it("clears the pending timeout on unmount", async () => {
    const { result, unmount } = renderHook(() => useCopy());

    await act(async () => void (await result.current.copy("text")));
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("returns false and stays idle when the clipboard rejects", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    const { result } = renderHook(() => useCopy());

    await act(async () => {
      expect(await result.current.copy("text")).toBe(false);
    });
    expect(result.current.copied).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
