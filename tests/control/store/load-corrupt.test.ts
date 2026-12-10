import { describe, expect, it } from "vitest";

describe("store first load with corrupt saved data", () => {
  it("falls back to the seeded sample rubric", async () => {
    window.localStorage.setItem("raser-db-v1", "{not valid json");
    
    const { getDB } = await import("@/control/store");
    
    expect(getDB().rubrics).toHaveLength(1);
    expect(getDB().rubrics[0].status).toBe("published");
    expect(getDB().journals).toEqual([]);
  });
});
