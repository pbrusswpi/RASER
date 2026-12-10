import { describe, expect, it } from "vitest";
import { buildReviewText, type ReviewContext } from "@/control/format";
import { INTRO, MATERIALS, REPLICATION, makeAssignment, makePaper, makeQuestion, makeRubric } from "../helpers/factories";
import { SECTIONS } from "@/entities/types";

// Questions are deliberately inserted out of section order.
const qRep = makeQuestion({ 
  id: "q-rep", 
  section: REPLICATION,
   text: "Replicated?" });

const qI1 = makeQuestion({ 
  id: "q-i1", 
  section: INTRO, 
  text: "Intro one" 
});

const qI2 = makeQuestion({ 
  id: "q-i2", 
  section: INTRO, 
  text: "Intro two" 
});

const rubric = makeRubric({ 
  name: "Plant rubric", 
  status: "published", 
  lowThreshold: 4, 
  highThreshold: 9, 
  questions: [qRep, qI1, qI2] 
});

const ctx = (answers: ReviewContext["assignment"]["answers"]): ReviewContext => ({
  rubric,
  paper: makePaper({ title: "Growth in vitro", authors: "A. One, B. Two" }),
  assignment: makeAssignment({ email: "rev@example.org", answers }),
  journalName: "Plant Journal",
  volume: 3,
  number: 2,
});

const partial = ctx({ "q-i1": { rating: 5, text: "Clear aim" }, "q-rep": { rating: 2, text: "Single run" } });
const lines = buildReviewText(partial).split("\n");
const RULE = "=".repeat(72);

describe("buildReviewText header", () => {
  it("is framed by 72-character rules and titled RASER REVIEW", () => {
    expect(lines[0]).toBe(RULE);
    expect(lines[1]).toBe("RASER REVIEW");
    expect(lines[2]).toBe(RULE);
    expect(lines[lines.length - 1]).toBe(RULE);
  });

  it("lists journal issue, paper, authors, rubric and reviewer", () => {
    expect(lines[3]).toBe("Journal : Plant Journal, Vol. 3 No. 2");
    expect(lines[4]).toBe("Paper   : Growth in vitro");
    expect(lines[5]).toBe("Authors : A. One, B. Two");
    expect(lines[6]).toBe("Rubric  : Plant rubric");
    expect(lines[7]).toBe("Reviewer: rev@example.org");
  });

  it("summarises the score out of the maximum with its quality class", () => {
    expect(lines[8]).toBe("Score   : 7 / 15 (Moderate quality)");
  });

  it("has no trailing newline", () => {
    expect(buildReviewText(partial).endsWith("\n")).toBe(false);
  });
});

describe("buildReviewText body", () => {
  it("prints each section heading once, in the fixed section order", () => {
    const heads = lines.filter((l) => l.startsWith("## "));
    
    expect(heads).toEqual([`## ${INTRO}`, `## ${REPLICATION}`]);
  });

  it("skips sections that have no questions", () => {
    expect(lines).not.toContain(`## ${MATERIALS}`);
  });

  it("numbers questions in rubric order, not insertion order", () => {
    const qs = lines.filter((l) => /^Q\d+\./.test(l));
    
    expect(qs).toEqual(["Q1. Intro one", "Q2. Intro two", "Q3. Replicated?"]);
  });

  it("shows the rating with its label and the reviewer's explanation", () => {
    expect(lines).toContain("    Rating: 5 / 5 (Yes, fully met)");
    expect(lines).toContain("    Answer: Clear aim");
    expect(lines).toContain("    Rating: 2 / 5 (Largely unmet)");
    expect(lines).toContain("    Answer: Single run");
  });

  it("marks unanswered questions and leaves them out of the score", () => {
    expect(lines).toContain("    Rating: unanswered");
    expect(lines).toContain("    Answer: ");
    expect(lines[8]).toContain("7 / 15");
  });

  it("covers every section exactly once when all five have questions", () => {
    const full = makeRubric({ questions: SECTIONS.map((s) => makeQuestion({ section: s })) });
    const text = buildReviewText({ ...partial, rubric: full, assignment: makeAssignment() });
    
    expect(text.split("\n").filter((l) => l.startsWith("## "))).toHaveLength(5);
  });
});

describe("buildReviewText quality class", () => {
  const scoreLine = (a: number, b: number, c: number) =>
    buildReviewText(ctx({ 
      "q-i1": { rating: a as 1, text: "x" }, 
      "q-i2": { rating: b as 1, text: "x" }, 
      "q-rep": { rating: c as 1, text: "x" } })).split("\n")[8];

  it("is High at or above the high threshold (9)", () => {
    expect(scoreLine(3, 3, 3)).toBe("Score   : 9 / 15 (High quality)");
  });

  it("is Moderate between the thresholds", () => {
    expect(scoreLine(3, 3, 2)).toBe("Score   : 8 / 15 (Moderate quality)");
    expect(scoreLine(2, 1, 1)).toBe("Score   : 4 / 15 (Moderate quality)");
  });

  it("is Low below the low threshold (4)", () => {
    expect(scoreLine(1, 1, 1)).toBe("Score   : 3 / 15 (Low quality)");
  });
});
