// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createWorkLogAction = vi.hoisted(() => vi.fn());
const updateWorkLogAction = vi.hoisted(() => vi.fn());
vi.mock("../actions", () => ({
  createWorkLogAction,
  updateWorkLogAction,
}));

const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({
  toast: {
    success: toastSuccess,
    error: toastError,
  },
}));

import { QuickLogDialog } from "./quick-log-dialog";

const projectId = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";

beforeEach(() => {
  vi.clearAllMocks();
  createWorkLogAction.mockResolvedValue({ ok: true });
  updateWorkLogAction.mockResolvedValue({ ok: true });
});

describe("QuickLogDialog", () => {
  it("applies duration presets (15m, 30m, 1h), normalizes participants, and closes with toast on save", async () => {
    const onOpenChange = vi.fn();

    render(
      <QuickLogDialog
        open
        onOpenChange={onOpenChange}
        projects={[{ id: projectId, name: "Forge" }]}
      />,
    );

    fireEvent.change(screen.getByLabelText("Summary"), {
      target: { value: "Weekly architecture sync" },
    });
    fireEvent.click(screen.getByRole("button", { name: "30m" }));
    fireEvent.change(screen.getByLabelText("Participants"), {
      target: { value: " Alice , bob, alice " },
    });
    fireEvent.change(screen.getByLabelText("Notes"), {
      target: { value: "Reviewed roadmap" },
    });

    fireEvent.submit(document.getElementById("quick-log-form")!);

    await waitFor(() => {
      expect(createWorkLogAction).toHaveBeenCalledWith(
        expect.objectContaining({
          summary: "Weekly architecture sync",
          durationMinutes: 30,
          participants: ["alice", "bob"],
          notes: "Reviewed roadmap",
        }),
      );
    });

    expect(toastSuccess).toHaveBeenCalledWith("Work log saved.");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows server validation errors without closing", async () => {
    createWorkLogAction.mockResolvedValue({
      ok: false,
      message: "Occurred time cannot be in the future.",
    });
    const onOpenChange = vi.fn();

    render(
      <QuickLogDialog
        open
        onOpenChange={onOpenChange}
        projects={[]}
      />,
    );

    fireEvent.change(screen.getByLabelText("Summary"), {
      target: { value: "Future sync" },
    });
    fireEvent.submit(document.getElementById("quick-log-form")!);

    await waitFor(() => {
      expect(screen.getByText("Occurred time cannot be in the future.")).toBeTruthy();
    });
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
