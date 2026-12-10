import { describe, expect, it } from "vitest";

// Each test file gets a fresh module registry, so this file sees the store's very first load.
describe("store first load with empty localStorage", () => {
  it("seeds the sample published rubric and nothing else", async () => {
    window.localStorage.clear();
    
    const { getDB } = await import("@/control/store");
    const db = getDB();
    
    expect(db.rubrics).toHaveLength(1);
    expect(db.rubrics[0].status).toBe("published");
    expect(db.journals).toEqual([]);
    expect(db.issues).toEqual([]);
    expect(db.papers).toEqual([]);
    expect(db.assignments).toEqual([]);
  });

  it("returns the same state object on repeated reads (stable snapshot)", async () => {
    const { getDB } = await import("@/control/store");
    
    expect(getDB()).toBe(getDB());
  });
});
