import { describe, expect, it } from "vitest";
import {
  getSwapDirection,
  isEditableTarget,
  shouldIgnoreHistoryShortcut,
} from "./keyboard";

function target(value: unknown): EventTarget {
  return value as EventTarget;
}

describe("keyboard helpers", () => {
  it("recognizes editable targets", () => {
    expect(isEditableTarget(target({ tagName: "INPUT" }))).toBe(true);
    expect(isEditableTarget(target({ tagName: "textarea" }))).toBe(true);
    expect(isEditableTarget(target({ tagName: "SELECT" }))).toBe(true);
    expect(
      isEditableTarget(target({ isContentEditable: true, tagName: "DIV" })),
    ).toBe(true);
    expect(
      isEditableTarget(
        target({
          tagName: "DIV",
          getAttribute: () => "true",
        }),
      ),
    ).toBe(true);
    expect(isEditableTarget(target({ tagName: "BUTTON" }))).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });

  it("ignores history shortcuts in inputs or while a dialog is open", () => {
    expect(
      shouldIgnoreHistoryShortcut(target({ tagName: "INPUT" }), false),
    ).toBe(true);
    expect(
      shouldIgnoreHistoryShortcut(target({ tagName: "BUTTON" }), true),
    ).toBe(true);
    expect(
      shouldIgnoreHistoryShortcut(target({ tagName: "BUTTON" }), false),
    ).toBe(false);
  });

  it("maps arrow keys to swap directions", () => {
    expect(getSwapDirection("ArrowLeft")).toBe(-1);
    expect(getSwapDirection("ArrowUp")).toBe(-1);
    expect(getSwapDirection("ArrowRight")).toBe(1);
    expect(getSwapDirection("ArrowDown")).toBe(1);
    expect(getSwapDirection("Enter")).toBeNull();
  });
});
