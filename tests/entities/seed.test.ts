import { describe, expect, it } from "vitest";
import { RATINGS, SECTIONS, maxScore, orderedQuestions } from "@/entities/types";
import { seedRubric } from "@/entities/seed";

describe("seedRubric", () => {
  const r = seedRubric();

  it("is a published rubric with a valid publication date", () => {
    expect(r.status).toBe("published");
    expect(Number.isNaN(Date.parse(r.publishedAt ?? ""))).toBe(false);
    expect(r.deprecatedAt).toBeUndefined();
  });

  it("has exactly one question per fixed section, in section order", () => {
    expect(orderedQuestions(r).map((q) => q.section)).toEqual([...SECTIONS]);
  });

  it("has thresholds that fit inside its maximum score", () => {
    expect(maxScore(r)).toBe(25);
    expect(r.lowThreshold).toBeLessThanOrEqual(r.highThreshold);
    expect(r.highThreshold).toBeLessThanOrEqual(maxScore(r));
  });

  it("explains every rating (5 to 1) of every question", () => {
    for (const q of r.questions) {
      for (const rating of RATINGS) 
        expect(q.explanations[rating].trim().length).toBeGreaterThan(0);
    }
  });

  it("prefixes each explanation with its rating meaning", () => {
    const e = r.questions[0].explanations;
    
    expect(e[5]).toMatch(/^Fully met:/);
    expect(e[4]).toMatch(/^Mostly met, minor gap:/);
    expect(e[3]).toMatch(/^Partially met:/);
    expect(e[2]).toMatch(/^Largely unmet:/);
    expect(e[1]).toMatch(/^Not reported:/);
  });

  it("generates fresh ids on every call", () => {
    const other = seedRubric();
    
    expect(other.id).not.toBe(r.id);
    
    const ids = [...r.questions, ...other.questions].map((q) => q.id);
    
    expect(new Set(ids).size).toBe(ids.length);
  });
});
