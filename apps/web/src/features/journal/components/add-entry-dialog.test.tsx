// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  createJournalEntryAction: vi.fn(),
}));

vi.mock("../actions", () => ({ createJournalEntryAction: mocks.createJournalEntryAction }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { AddEntryDialog } from "./add-entry-dialog";

afterEach(() => {
  cleanup();
  mocks.createJournalEntryAction.mockReset();
});

function renderDialog() {
  return render(
    <AddEntryDialog
      date="2026-11-11"
      projects={[]}
      isOpen
      onOpenChange={vi.fn()}
    />,
  );
}

describe("AddEntryDialog", () => {
  it("prefills the day and does not submit an empty body", async () => {
    renderDialog();
    expect((screen.getByLabelText("Date") as HTMLInputElement).value).toBe("2026-11-11");

    fireEvent.click(screen.getByRole("button", { name: "Save Entry" }));

    await waitFor(() => expect(screen.getByText("Write something.")).toBeTruthy());
    expect(mocks.createJournalEntryAction).not.toHaveBeenCalled();
  });

  it("submits the entry with the edited date", async () => {
    mocks.createJournalEntryAction.mockResolvedValue({ ok: true });
    renderDialog();

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-11-10" } });
    fireEvent.change(screen.getByLabelText("What happened"), {
      target: { value: "Met the client" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Entry" }));

    await waitFor(() =>
      expect(mocks.createJournalEntryAction).toHaveBeenCalledWith({
        entryDate: "2026-11-10",
        kind: "other",
        body: "Met the client",
        projectId: null,
      }),
    );
  });
});
