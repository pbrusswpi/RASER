import { beforeEach, describe, expect, it } from "vitest";
import { editor } from "@/control/controllers";
import { getDB } from "@/control/store";
import { makeAssignment, makeIssue, makeJournal, makePaper, makePublishedRubric, makeRubric } from "../helpers/factories";
import { resetDB } from "../helpers/db";

beforeEach(() => resetDB());

// This files tests use cases associated with the editor:
// Register Journal
// Withdraw Journal
// Create Issue
// Delete Issue
// Add Paper
// Withdraw Paper
// Assign Reviewer
// Unassign Reviewer
// Generate RubricURL
// Close Paper

/** One published rubric, one journal, one issue and one paper. */
function seed() {
  const rubric = makePublishedRubric();
  const journal = makeJournal();
  const issue = makeIssue({ journalId: journal.id });
  const paper = makePaper({ issueId: issue.id, rubricId: rubric.id });
  
  resetDB({ rubrics: [rubric], journals: [journal], issues: [issue], papers: [paper] });
  
  return { rubric, journal, issue, paper };
}

describe("editor.registerJournal / withdrawJournal", () => {
  it("registers an active journal with no adopted rubrics", () => {
    const id = editor.registerJournal("  Journal of Plants ");
    
    expect(getDB().journals.find((j) => j.id === id)).toEqual({ id, name: "Journal of Plants", status: "active", adoptedRubricIds: [] });
  });

  it("rejects a blank journal name", () => {
    expect(() => 
      editor.registerJournal(" ")).toThrow("Journal name is required");
    expect(getDB().journals).toHaveLength(0);
  });

  it("withdraws only the chosen journal and keeps it in the system", () => {
    const a = makeJournal(); const b = makeJournal();
    
    resetDB({ journals: [a, b] });
    
    editor.withdrawJournal(a.id);
    
    expect(getDB().journals.map((j) => j.status)).toEqual(["withdrawn", "active"]);
  });
});

describe("editor.adoptRubric", () => {
  it("adds a published rubric to the journal", () => {
    const { journal, rubric } = seed();
    
    editor.adoptRubric(journal.id, rubric.id);
    
    expect(getDB().journals[0].adoptedRubricIds).toEqual([rubric.id]);
  });

  it("does not add the same rubric twice", () => {
    const { journal, rubric } = seed();
    
    editor.adoptRubric(journal.id, rubric.id);
    editor.adoptRubric(journal.id, rubric.id);
    
    expect(getDB().journals[0].adoptedRubricIds).toHaveLength(1);
  });

  it("only accepts published rubrics", () => {
    const journal = makeJournal();
    const draft = makeRubric(); const dep = makePublishedRubric({ status: "deprecated" });
    
    resetDB({ journals: [journal], 
      rubrics: [draft, dep] 
    });
    
    expect(() => 
      editor.adoptRubric(journal.id, draft.id)).toThrow("Only published rubrics can be adopted");
    expect(() => 
      editor.adoptRubric(journal.id, dep.id)).toThrow("Only published rubrics can be adopted");
    expect(() => 
      editor.adoptRubric(journal.id, "missing")).toThrow("Only published rubrics can be adopted");
  });

  it("leaves other journals alone", () => {
    const { journal, rubric } = seed();
    const other = makeJournal();
    
    resetDB({ ...getDB(), journals: [journal, other] });
    
    editor.adoptRubric(journal.id, rubric.id);
    
    expect(getDB().journals[1].adoptedRubricIds).toEqual([]);
  });
});

describe("editor.createIssue", () => {
  const msg = "Volume must be 1 or more and Number must be between 1 and 12";

  it("creates an issue with a volume number and a number", () => {
    const journal = makeJournal();
    
    resetDB({ journals: [journal] });
    
    editor.createIssue(journal.id, 4, 2);

    expect(getDB().issues[0]).toMatchObject({ 
      journalId: journal.id, 
      volume: 4, 
      number: 2 
    });
    
    expect(getDB().issues[0].id).toBeTruthy();
  });

  it("accepts the full 1 to 12 range for the number", () => {
    editor.createIssue("j", 1, 1);
    editor.createIssue("j", 1, 12);
    expect(getDB().issues).toHaveLength(2);
  });

  it("rejects invalid volumes and numbers", () => {
    expect(() => 
      editor.createIssue("j", 0, 1)).toThrow(msg);
    expect(() => 
      editor.createIssue("j", 1.5, 1)).toThrow(msg);
    expect(() => 
      editor.createIssue("j", 1, 0)).toThrow(msg);
    expect(() => 
      editor.createIssue("j", 1, 13)).toThrow(msg);
    expect(() => 
      editor.createIssue("j", 1, 2.5)).toThrow(msg);
    expect(() => 
      editor.createIssue("j", Number.NaN, 1)).toThrow(msg);
    expect(getDB().issues).toHaveLength(0);
  });

  it("rejects a duplicate volume and number within the same journal", () => {
    editor.createIssue("j", 2, 3);
    expect(() => editor.createIssue("j", 2, 3)).toThrow("That issue already exists");
  });

  it("allows the same volume and number in another journal, or a different number", () => {
    editor.createIssue("j1", 2, 3);
    editor.createIssue("j2", 2, 3);
    editor.createIssue("j1", 2, 4);
    expect(getDB().issues).toHaveLength(3);
  });
});

describe("editor.deleteIssue", () => {
  it("deletes the issue together with its papers, keeping other issues", () => {
    const { journal, issue, paper } = seed();
    const other = makeIssue({ journalId: journal.id, volume: 9 });
    const otherPaper = makePaper({ issueId: other.id });
    
    resetDB({ 
      ...getDB(), 
      issues: [issue, other], 
      papers: [paper, otherPaper] 
    });
    
    editor.deleteIssue(issue.id);
    
    expect(getDB().issues.map((i) => i.id)).toEqual([other.id]);
    expect(getDB().papers.map((p) => p.id)).toEqual([otherPaper.id]);
  });

  it("is blocked once any paper in the issue has a reviewer", () => {
    const { issue, paper } = seed();
    
    resetDB({ 
      ...getDB(), 
      assignments: [makeAssignment({ paperId: paper.id })] 
    });

    const before = getDB();
    
    expect(() => 
      editor.deleteIssue(issue.id)).toThrow("Cannot delete an issue once reviewers are assigned to its papers");
    expect(getDB()).toBe(before);
  });

  it("is not blocked by reviewers on papers in other issues", () => {
    const { journal, issue } = seed();
    const other = makeIssue({ 
      journalId: journal.id, 
      volume: 9 });
    const otherPaper = makePaper({ issueId: other.id });
    
    resetDB({ 
      ...getDB(), 
      issues: [issue, other], 
      papers: [...getDB().papers, otherPaper], 
      assignments: [makeAssignment({ paperId: otherPaper.id })] 
    });

    editor.deleteIssue(issue.id);

    expect(getDB().issues.map((i) => i.id)).toEqual([other.id]);
  });
});

describe("editor.addPaper", () => {
  it("adds a paper to the issue with its rubric and trims title and authors", () => {
    const { issue, rubric } = seed();

    editor.addPaper(issue.id, "  New paper ", " B. Writer ", rubric.id);
    
    const added = getDB().papers[1];

    expect(added).toMatchObject({ issueId: issue.id, title: "New paper", authors: "B. Writer", rubricId: rubric.id });
  });

  it("requires a title, authors and a rubric", () => {
    const { issue, rubric } = seed();
    
    expect(() => 
      editor.addPaper(issue.id, " ", "A", rubric.id)).toThrow("Paper title is required");
    expect(() => 
      editor.addPaper(issue.id, "T", " ", rubric.id)).toThrow("Authors is required");
    expect(() => 
      editor.addPaper(issue.id, "T", "A", "")).toThrow("Choose a rubric for this paper");
    expect(getDB().papers).toHaveLength(1);
  });
});

describe("editor.withdrawPaper", () => {
  it("removes a paper that has no reviewers", () => {
    const { paper } = seed();
    
    editor.withdrawPaper(paper.id);
    
    expect(getDB().papers).toHaveLength(0);
  });

  it("is blocked once a reviewer is assigned", () => {
    const { paper } = seed();

    resetDB({ 
      ...getDB(), 
      assignments: [makeAssignment({ paperId: paper.id })] });
    expect(() => editor.withdrawPaper(paper.id)).toThrow("Cannot withdraw a paper once reviewers are assigned");
    expect(getDB().papers).toHaveLength(1);
  });
  it("keeps other papers", () => {
    const { issue, paper, rubric } = seed();
    const other = makePaper({ issueId: issue.id, rubricId: rubric.id });
    resetDB({ ...getDB(), papers: [paper, other] });
    editor.withdrawPaper(paper.id);
    expect(getDB().papers.map((p) => p.id)).toEqual([other.id]);
  });
});

describe("editor.assignReviewer", () => {
  it("assigns a reviewer by email with a deadline and no access yet", () => {
    const { paper } = seed();
    
    editor.assignReviewer(paper.id, "Reviewer@Example.org ", "2026-12-01");
    
    const [a] = getDB().assignments;
    
    expect(a).toMatchObject({ 
      paperId: paper.id, 
      email: "reviewer@example.org", 
      deadline: "2026-12-01", 
      status: "assigned", answers: {} 
    });
    expect(a.token).toBeUndefined();
    expect(a.pin).toBeUndefined();
  });

  it("allows as many reviewers per paper as the editor wants", () => {
    const { paper } = seed();
    
    editor.assignReviewer(paper.id, "a@x.org", "2026-12-01");
    editor.assignReviewer(paper.id, "b@x.org", "2026-12-01");
    editor.assignReviewer(paper.id, "c@x.org", "2026-12-01");
    
    expect(getDB().assignments).toHaveLength(3);
  });

  it("rejects malformed emails", () => {
    const { paper } = seed();
    for (const bad of ["plain", "a@b", "a b@c.org", "@x.org", "a@.org"]) {
      expect(() => editor.assignReviewer(paper.id, bad, "2026-12-01")).toThrow("Enter a valid email address");
    }
    expect(() => editor.assignReviewer(paper.id, "  ", "2026-12-01")).toThrow("Reviewer email is required");
  });

  it("requires a deadline", () => {
    const { paper } = seed();
    
    expect(() => editor.assignReviewer(paper.id, "a@x.org", "")).toThrow("Set a review deadline");
  });

  it("rejects the same reviewer twice on one paper, ignoring case", () => {
    const { paper } = seed();
    editor.assignReviewer(paper.id, "a@x.org", "2026-12-01");
    expect(() => editor.assignReviewer(paper.id, "A@X.org", "2026-12-01")).toThrow("That reviewer is already assigned to this paper");
  });

  it("lets the same reviewer review different papers", () => {
    const { issue, paper, rubric } = seed();
    const other = makePaper({ 
      issueId: issue.id, 
      rubricId: rubric.id 
    });
    
    resetDB({ 
      ...getDB(), 
      papers: [paper, other] 
    });
    
    editor.assignReviewer(paper.id, "a@x.org", "2026-12-01");
    editor.assignReviewer(other.id, "a@x.org", "2026-12-01");
    
    expect(getDB().assignments).toHaveLength(2);
  });
});

describe("editor.unassignReviewer", () => {
  it("removes an assigned or in-progress reviewer", () => {
    const a = makeAssignment(); 
    const b = makeAssignment({ status: "in_progress" });
    
    resetDB({ assignments: [a, b] });
    
    editor.unassignReviewer(a.id);
    editor.unassignReviewer(b.id);
    
    expect(getDB().assignments).toHaveLength(0);
  });

  it("refuses once the review is completed", () => {
    const a = makeAssignment({ status: "completed" });
    
    resetDB({ assignments: [a] });
    
    expect(() => 
      editor.unassignReviewer(a.id)).toThrow("A completed review cannot be unassigned");
  });

  it("fails for an unknown assignment", () => {
    expect(() => 
      editor.unassignReviewer("missing")).toThrow("Assignment not found");
  });
});

describe("editor.generateAccess (RubricURL + PIN)", () => {
  it("creates a unique token and a six-digit PIN without changing the status", () => {
    const a = makeAssignment({ status: "in_progress" });
    
    resetDB({ assignments: [a] });
    
    editor.generateAccess(a.id);
    
    const got = getDB().assignments[0];
    
    expect(got.token).toBeTruthy();
    expect(got.pin).toMatch(/^\d{6}$/);
    expect(got.status).toBe("in_progress");
  });

  it("always produces a PIN from 100000 to 999999", () => {
    const a = makeAssignment();

    resetDB({ assignments: [a] });

    for (let i = 0; i < 100; i++) {
      editor.generateAccess(a.id);
      const pin = Number(getDB().assignments[0].pin);
      expect(pin).toBeGreaterThanOrEqual(100000);
      expect(pin).toBeLessThanOrEqual(999999);
    }
  });

  it("gives each reviewer a different token, and regenerating replaces the old token", () => {
    const a = makeAssignment(); 
    const b = makeAssignment();
    
    resetDB({ assignments: [a, b] });
    
    editor.generateAccess(a.id);
    editor.generateAccess(b.id);
    
    const [ta, tb] = getDB().assignments.map((x) => x.token);
    
    expect(ta).not.toBe(tb);
    
    editor.generateAccess(a.id);
    expect(getDB().assignments[0].token).not.toBe(ta);
  });

  it("refuses for a completed review and for an unknown assignment", () => {
    const a = makeAssignment({ status: "completed" });
    resetDB({ assignments: [a] });
    expect(() => 
      editor.generateAccess(a.id)).toThrow("This review is already complete");
    expect(() => 
      editor.generateAccess("missing")).toThrow("Assignment not found");
  });
});

describe("editor.closePaper", () => {
  it("removes the paper and all of its reviews once every review is completed", () => {
    const { issue, paper, rubric } = seed();
    const other = makePaper({ 
      issueId: issue.id, 
      rubricId: rubric.id });
    const keep = makeAssignment({ paperId: other.id });
    
    resetDB({
      ...getDB(),
      papers: [paper, other],
      assignments: [makeAssignment({ paperId: paper.id, status: "completed" }), makeAssignment({ paperId: paper.id, status: "completed" }), keep],
    });

    editor.closePaper(paper.id);

    expect(getDB().papers.map((p) => p.id)).toEqual([other.id]);
    expect(getDB().assignments.map((a) => a.id)).toEqual([keep.id]);
  });

  it("needs at least one review", () => {
    const { paper } = seed();
    expect(() => editor.closePaper(paper.id)).toThrow("All assigned reviews must be completed before closing a paper");
  });

  it("is blocked while any review is unfinished", () => {
    const { paper } = seed();
    
    resetDB({ 
      ...getDB(), 
      assignments: [
        makeAssignment({ paperId: paper.id, status: "completed" }), 
        makeAssignment({ paperId: paper.id, status: "in_progress" })
      ] 
    });

    expect(() => 
      editor.closePaper(paper.id)).toThrow("All assigned reviews must be completed before closing a paper");
    
    expect(getDB().papers).toHaveLength(1);
  });
});
