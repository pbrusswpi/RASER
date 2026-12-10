import { beforeEach, describe, expect, it } from "vitest";
import { designer, editor, reviewer } from "@/control/controllers";
import { buildReviewText } from "@/control/format";
import { getDB } from "@/control/store";
import { INTRO, REPLICATION, filledExplanations } from "../helpers/factories";
import { resetDB } from "../helpers/db";

beforeEach(() => resetDB());

describe("end-to-end review workflow", () => {
  it("runs from rubric design to a closed paper", () => {
    const rubricId = designer.create("In Vitro Rubric");
    designer.addQuestion(rubricId, INTRO, { text: "Is the aim clear?", explanations: filledExplanations() });
    designer.addQuestion(rubricId, REPLICATION, { text: "Were experiments replicated?", explanations: filledExplanations() });
    designer.edit(rubricId, { name: "In Vitro Rubric", lowThreshold: 3, highThreshold: 8 });
    designer.publish(rubricId);
    expect(getDB().rubrics[0].status).toBe("published");

    // Journal editor
    const journalId = editor.registerJournal("Plant Journal");
    editor.adoptRubric(journalId, rubricId);
    editor.createIssue(journalId, 3, 2);
    const issue = getDB().issues[0];
    editor.addPaper(issue.id, "Growth in vitro", "A. One", rubricId);
    const paper = getDB().papers[0];
    editor.assignReviewer(paper.id, "rev@example.org", "2026-12-31");
    const assignment = () => getDB().assignments[0];
    editor.generateAccess(assignment().id);
    expect(assignment().token).toBeTruthy();
    expect(assignment().pin).toMatch(/^\d{6}$/);

    expect(() => editor.withdrawPaper(paper.id)).toThrow();
    expect(() => editor.deleteIssue(issue.id)).toThrow();
    expect(() => editor.closePaper(paper.id)).toThrow();

    // Reviewer
    const [q1, q2] = getDB().rubrics[0].questions;
    reviewer.updateAnswer(assignment().id, q1.id, 5, "Aim is explicit");
    expect(() => reviewer.complete(assignment().id)).toThrow("Answer every question");
    reviewer.updateAnswer(assignment().id, q2.id, 4, "Replicates reported");
    reviewer.complete(assignment().id);
    expect(assignment().status).toBe("completed");
    expect(() => reviewer.updateAnswer(assignment().id, q1.id, 1, "No")).toThrow();

    const text = buildReviewText({ rubric: getDB().rubrics[0], paper, assignment: assignment(), journalName: "Plant Journal", volume: issue.volume, number: issue.number });
    expect(text).toContain("Score   : 9 / 10 (High quality)");
    expect(text).toContain("Answer: Aim is explicit");
    editor.closePaper(paper.id);
    expect(getDB().papers).toHaveLength(0);
    expect(getDB().assignments).toHaveLength(0);
    expect(getDB().rubrics).toHaveLength(1);
  });

  it("keeps a published rubric usable after it is deprecated and replaced", () => {
    const make = (name: string) => {
      const id = designer.create(name);
      designer.addQuestion(id, INTRO, { text: "Q?", explanations: filledExplanations() });
      designer.edit(id, { name, lowThreshold: 1, highThreshold: 5 });
      designer.publish(id);
      return id;
    };
    
    const oldId = make("Old"); const newId = make("New");
    designer.deprecate(oldId, newId);
    const old = getDB().rubrics.find((r) => r.id === oldId)!;
    expect(old.status).toBe("deprecated");
    expect(old.replacedBy).toBe(newId);
    expect(() => designer.remove(oldId)).toThrow("cannot be deleted");
    expect(() => editor.adoptRubric(editor.registerJournal("J"), oldId)).toThrow("Only published rubrics can be adopted");
  });
});
