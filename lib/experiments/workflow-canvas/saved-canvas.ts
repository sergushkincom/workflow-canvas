import {
  flowFromSnapshot,
  parseSnapshot,
  snapshotFromFlow,
  type CanvasSnapshot,
} from "./canvas-link";
import type { Flow } from "./types";

export const SAVED_CANVAS_STORAGE_KEY = "workflow-canvas.saved-workflow";

export type SavedCanvasStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

/** The one workflow this browser keeps. */
export type SavedCanvas = {
  name: string;
  flow: Flow;
  askBelow: number;
};

/** The scroll position is not worth restoring here, so every copy uses the same one. */
const NO_SCROLL = { x: 0, y: 0 };

function storageOrBrowser(
  storage: SavedCanvasStorage | undefined,
): SavedCanvasStorage | null {
  if (storage) {
    return storage;
  }
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Returns false when the browser did not keep it, so the page never claims otherwise. */
export function saveCanvas(
  { name, flow, askBelow }: SavedCanvas,
  storage?: SavedCanvasStorage,
): boolean {
  const target = storageOrBrowser(storage);
  const snapshot = snapshotFromFlow(name, flow, NO_SCROLL, askBelow);
  if (!target || !snapshot) {
    return false;
  }
  try {
    target.setItem(SAVED_CANVAS_STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

/** Anything unreadable counts as nothing saved. */
export function readSavedCanvas(
  storage?: SavedCanvasStorage,
): SavedCanvas | null {
  try {
    const raw = storageOrBrowser(storage)?.getItem(SAVED_CANVAS_STORAGE_KEY);
    const snapshot = raw ? parseSnapshot(JSON.parse(raw)) : null;
    if (!snapshot) {
      return null;
    }
    return {
      name: snapshot.name,
      flow: flowFromSnapshot(snapshot),
      askBelow: snapshot.askBelow,
    };
  } catch {
    return null;
  }
}

export function clearSavedCanvas(storage?: SavedCanvasStorage): void {
  try {
    storageOrBrowser(storage)?.removeItem(SAVED_CANVAS_STORAGE_KEY);
  } catch {
    // Storage is blocked, so there was nothing to remove.
  }
}

/** True when a link holds the saved workflow itself, for example after Copy link and a reload. */
export function isSavedCanvas(
  snapshot: CanvasSnapshot,
  saved: SavedCanvas | null,
): boolean {
  if (!saved) {
    return false;
  }
  const own = snapshotFromFlow(
    saved.name,
    saved.flow,
    snapshot.viewport,
    saved.askBelow,
  );
  return JSON.stringify(own) === JSON.stringify(snapshot);
}
