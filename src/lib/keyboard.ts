/**
 * Small, testable keyboard helpers shared by the editor.
 */

/** True when a keyboard event originates inside an editable field. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
  };
  const tagName = element.tagName?.toUpperCase();
  if (
    tagName === "INPUT" ||
    tagName === "TEXTAREA" ||
    tagName === "SELECT"
  ) {
    return true;
  }
  if (element.isContentEditable) return true;
  const contentEditable = element.getAttribute?.("contenteditable");
  return contentEditable !== null && contentEditable !== undefined && contentEditable !== "false";
}

/**
 * Whether the global undo/redo shortcut should be ignored because the user is
 * typing or a modal dialog is open.
 */
export function shouldIgnoreHistoryShortcut(
  target: EventTarget | null,
  hasOpenDialog: boolean,
): boolean {
  return hasOpenDialog || isEditableTarget(target);
}

/** Arrow keys that move a selected photo one position backward/forward. */
export function getSwapDirection(key: string): -1 | 1 | null {
  if (key === "ArrowLeft" || key === "ArrowUp") return -1;
  if (key === "ArrowRight" || key === "ArrowDown") return 1;
  return null;
}
