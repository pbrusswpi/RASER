import { describe, expect, it } from "vitest";
import { makeJournal, makeRubric } from "../../helpers/factories";

describe("store first load with saved data", () => {
  it("restores the saved state instead of seeding", async () => {
    const saved = { 
      rubrics: [makeRubric({ id: "saved-rubric" })], 
      journals: [makeJournal({ id: "saved-journal" })], 
      issues: [], 
      papers: [], 
      assignments: [] 
    };
    
    window.localStorage.setItem("raser-db-v1", JSON.stringify(saved));
    
    const { getDB } = await import("@/control/store");
    
    expect(getDB()).toEqual(saved);
  });
});
