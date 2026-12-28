import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { snapshotFromFlow } from "./canvas-link";
import {
  SAVED_CANVAS_STORAGE_KEY,
  clearSavedCanvas,
  isSavedCanvas,
  readSavedCanvas,
  saveCanvas,
  type SavedCanvasStorage,
} from "./saved-canvas";
import { TEMPLATES, materializeTemplate } from "./templates";

function memoryStorage(initial?: string): SavedCanvasStorage {
  const values = new Map<string, string>();
  if (initial !== undefined) {
    values.set(SAVED_CANVAS_STORAGE_KEY, initial);
  }
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
}

describe("saved workflow", () => {
  test("every template comes back as it was saved", () => {
    for (const template of TEMPLATES) {
      const storage = memoryStorage();
      const canvas = {
        name: template.name,
        flow: materializeTemplate(template),
        askBelow: 70,
      };
      assert.equal(saveCanvas(canvas, storage), true);
      assert.deepEqual(readSavedCanvas(storage), canvas);
    }
  });

  test("damaged or foreign data counts as nothing saved", () => {
    for (const raw of ["", "{", "null", "[]", '{"v":2}', '{"v":1,"nodes":[]}']) {
      assert.equal(readSavedCanvas(memoryStorage(raw)), null);
    }
  });

  test("a full or blocked storage reports that nothing was kept", () => {
    const blocked: SavedCanvasStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    const flow = materializeTemplate(TEMPLATES[0]);
    assert.equal(saveCanvas({ name: "A", flow, askBelow: 70 }, blocked), false);
    assert.equal(readSavedCanvas(blocked), null);
    assert.doesNotThrow(() => clearSavedCanvas(blocked));
  });

  test("clearing removes it", () => {
    const storage = memoryStorage();
    const flow = materializeTemplate(TEMPLATES[0]);
    saveCanvas({ name: "A", flow, askBelow: 70 }, storage);
    clearSavedCanvas(storage);
    assert.equal(readSavedCanvas(storage), null);
  });

  test("a link to the saved workflow is recognised, a changed one is not", () => {
    const flow = materializeTemplate(TEMPLATES[0]);
    const saved = { name: "A", flow, askBelow: 70 };
    const same = snapshotFromFlow("A", flow, { x: 0, y: 120 }, 70);
    const other = snapshotFromFlow("B", flow, { x: 0, y: 0 }, 70);
    assert.ok(same && other);
    assert.equal(isSavedCanvas(same, saved), true);
    assert.equal(isSavedCanvas(other, saved), false);
    assert.equal(isSavedCanvas(same, null), false);
  });
});
