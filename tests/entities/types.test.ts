import { describe, expect, it } from "vitest";
import { RATINGS, RATING_LABELS, SECTIONS, blankExplanations, classify, fmtDate, maxScore, orderedQuestions } from "@/entities/types";
import { INTRO, MATERIALS, REPLICATION, makeQuestion } from "../helpers/factories";

describe("SECTIONS", () => {
  it("lists the five fixed sections in order", () => {
    expect([...SECTIONS]).toEqual([
      "Introduction",
      "Materials & Sourcing",
      "Methodology & Reproducibility",
      "Replication, Risk of Bias & Statistics",
      "Reporting & Transparency",
    ]);
  });

  it("has no duplicates", () => {
    expect(new Set(SECTIONS).size).toBe(SECTIONS.length);
  });
});

describe("ratings", () => {
  it("orders ratings from 5 down to 1", () => {
    expect(RATINGS).toEqual([5, 4, 3, 2, 1]);
  });

  it("labels every rating", () => {
    for (const r of RATINGS) 
      expect(RATING_LABELS[r]).toBeTruthy();
  });

  it("uses the case study wording at both ends of the scale", () => {
    expect(RATING_LABELS[5]).toBe("Yes, fully met");
    expect(RATING_LABELS[1]).toBe("No / not reported");
  });
});

describe("blankExplanations", () => {
  it("returns an empty string for every rating", () => {
    expect(blankExplanations()).toEqual({ 5: "", 4: "", 3: "", 2: "", 1: "" });
  });

  it("returns a new object each call so forms never share state", () => {
    expect(blankExplanations()).not.toBe(blankExplanations());
  });
});

describe("maxScore", () => {
  it("is 0 for a rubric without questions", () => {
    expect(maxScore({ questions: [] })).toBe(0);
  });

  it("is 5 times the number of questions", () => {
    expect(maxScore({ questions: [makeQuestion()] })).toBe(5);
    expect(maxScore({ questions: [makeQuestion(), makeQuestion(), makeQuestion()] })).toBe(15);
  });
});

describe("classify (case study example: >= 55 high, 40 to 54 moderate, < 40 low)", () => {
  const t = { lowThreshold: 40, highThreshold: 55 };
  const cases: Array<[number, string]> = [[60, "High"], [55, "High"], [54, "Moderate"], [40, "Moderate"], [39, "Low"], [0, "Low"]];
  
  for (const [score, expected] of cases) {
    it(`scores ${score} as ${expected}`, () => {
      expect(classify(score, t)).toBe(expected);
    });
  }
  it("has no moderate band when both thresholds are equal", () => {
    const same = { lowThreshold: 10, highThreshold: 10 };
    expect(classify(10, same)).toBe("High");
    expect(classify(9, same)).toBe("Low");
  });
});

describe("orderedQuestions", () => {
  const q1 = makeQuestion({ id: "rep", section: REPLICATION });
  const q2 = makeQuestion({ id: "intro-a", section: INTRO });
  const q3 = makeQuestion({ id: "mat", section: MATERIALS });
  const q4 = makeQuestion({ id: "intro-b", section: INTRO });

  it("groups questions by the fixed section order", () => {
    expect(orderedQuestions({ 
      questions: [q1, q2, q3, q4] }).map((q) => q.id)).toEqual(["intro-a", "intro-b", "mat", "rep"]);
  });

  it("keeps insertion order inside a section", () => {
    const ids = orderedQuestions({ questions: [q4, q2] }).map((q) => q.id);
    expect(ids).toEqual(["intro-b", "intro-a"]);
  });

  it("does not mutate its input", () => {
    const input = [q1, q2];
    orderedQuestions({ questions: input });
    expect(input.map((q) => q.id)).toEqual(["rep", "intro-a"]);
  });

  it("returns an empty list for no questions", () => {
    expect(orderedQuestions({ questions: [] })).toEqual([]);
  });
});

describe("fmtDate", () => {
  it("shows a dash when there is no date", () => {
    expect(fmtDate(undefined)).toBe("—");
    expect(fmtDate("")).toBe("—");
  });
  
  it("formats an ISO date for the local locale", () => {
    const iso = "2026-03-09T12:00:00.000Z";
    expect(fmtDate(iso)).toBe(new Date(iso).toLocaleDateString());
  });
});
