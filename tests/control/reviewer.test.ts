import { beforeEach, describe, expect, it } from "vitest";
import { reviewer } from "@/control/controllers";
import { getDB } from "@/control/store";
import { makeAssignment, makePaper, makePublishedRubric } from "../helpers/factories";
import { resetDB } from "../helpers/db";

const rubric = makePublishedRubric();
const [q1, q2] = rubric.questions;
const paper = makePaper({ rubricId: rubric.id });
const mine = () => getDB().assignments.find((a) => a.id === "a1")!;

beforeEach(() => {
  resetDB({
    rubrics: [rubric],
    papers: [paper],
    assignments: [makeAssignment({ id: "a1", paperId: paper.id }), makeAssignment({ id: "a2", paperId: paper.id, email: "other@example.org" })],
  });
});

describe("reviewer.updateAnswer", () => {
  it("records the rating and trimmed explanation and marks the review in progress", () => {
    reviewer.updateAnswer("a1", q1.id, 4, "  Minor gap in sourcing  ");
    
    expect(mine().answers[q1.id]).toEqual({ rating: 4, text: "Minor gap in sourcing" });
    expect(mine().status).toBe("in_progress");
  });

  it("keeps partial work: answers to other questions stay when one is updated", () => {
    reviewer.updateAnswer("a1", q1.id, 5, "Great");
    reviewer.updateAnswer("a1", q2.id, 2, "Weak");
    
    expect(Object.keys(mine().answers)).toHaveLength(2);
  });

  it("overwrites an earlier answer to the same question", () => {
    reviewer.updateAnswer("a1", q1.id, 2, "First");
    reviewer.updateAnswer("a1", q1.id, 5, "Second");
    
    expect(mine().answers[q1.id]).toEqual({ rating: 5, text: "Second" });
  });

  it("requires an explanation", () => {
    expect(() => 
      reviewer.updateAnswer("a1", q1.id, 3, "   ")).toThrow("An explanation is required");
    expect(mine().answers).toEqual({});
    expect(mine().status).toBe("assigned");
  });

  it("only changes the reviewer's own assignment", () => {
    reviewer.updateAnswer("a1", q1.id, 3, "Partial");
    expect(getDB().assignments.find((a) => a.id === "a2")!.answers).toEqual({});
  });

  it("is blocked once the review is completed", () => {
    resetDB({ ...getDB(), assignments: [makeAssignment({ id: "a1", paperId: paper.id, status: "completed" })] });
    expect(() => 
      reviewer.updateAnswer("a1", q1.id, 3, "Late")).toThrow("This review is complete and can no longer be changed");
  });

  it("fails for an unknown assignment", () => {
    expect(() => 
      reviewer.updateAnswer("missing", q1.id, 3, "x")).toThrow("Assignment not found");
  });

  it.todo("rejects ratings outside 1 to 5 (the UI restricts this, the controller does not)");
  it.todo("rejects a question id that is not part of the paper's rubric");
});

describe("reviewer.complete", () => {
  it("completes the review once every question is answered and stamps the time", () => {
    reviewer.updateAnswer("a1", q1.id, 5, "Yes");
    reviewer.updateAnswer("a1", q2.id, 4, "Mostly");
    reviewer.complete("a1");
    
    expect(mine().status).toBe("completed");
    expect(Number.isNaN(Date.parse(mine().completedAt ?? ""))).toBe(false);
  });
  
  it("refuses while any question is unanswered", () => {
    reviewer.updateAnswer("a1", q1.id, 5, "Yes");
    
    expect(() => 
      reviewer.complete("a1")).toThrow("Answer every question before completing the review");
    expect(mine().status).toBe("in_progress");
  });

  it("locks the review: answers can no longer be updated", () => {
    reviewer.updateAnswer("a1", q1.id, 5, "Yes");
    reviewer.updateAnswer("a1", q2.id, 4, "Mostly");
    reviewer.complete("a1");
    
    expect(() => 
      reviewer.updateAnswer("a1", q1.id, 1, "Changed my mind")).toThrow("can no longer be changed");
    expect(mine().answers[q1.id].rating).toBe(5);
  });

  it("does not complete other reviewers' assignments", () => {
    reviewer.updateAnswer("a1", q1.id, 5, "Yes");
    reviewer.updateAnswer("a1", q2.id, 4, "Mostly");
    reviewer.complete("a1");
    expect(getDB().assignments.find((a) => a.id === "a2")!.status).toBe("assigned");
  });

  it("fails clearly when the assignment, paper or rubric is missing", () => {
    expect(() => 
      reviewer.complete("missing")).toThrow("Assignment not found");
    
    resetDB({ ...getDB(), papers: [] });
    
    expect(() => 
      reviewer.complete("a1")).toThrow("Paper not found");
    
    resetDB({ ...getDB(), papers: [paper], rubrics: [] });
    
    expect(() => 
      reviewer.complete("a1")).toThrow("Rubric not found");
  });
});
