// This file tests the following use cases: 
// Create Rubric
// Edit Rubric
// Publish Rubric
// Delete Rubric
// Duplicate Rubric
// Add Question
// Edit Question
// Delete Question


import { beforeEach, describe, expect, it } from "vitest";
import { designer } from "@/control/controllers";
import { getDB } from "@/control/store";
import { blankExplanations } from "@/entities/types";
import { INTRO, REPLICATION, filledExplanations, makePublishedRubric, makeQuestion, makeRubric } from "../helpers/factories";
import { resetDB } from "../helpers/db";

const find = (id: string) => getDB().rubrics.find((r) => r.id === id);
const input = (text = "Is it clear?") => ({ text, explanations: filledExplanations() });

beforeEach(() => resetDB());

describe("designer.create", () => {
  it("adds an unpublished rubric with default thresholds and no questions", () => {
    const id = designer.create("My rubric");
    expect(find(id)).toMatchObject({ id, name: "My rubric", status: "draft", lowThreshold: 40, highThreshold: 55, questions: [] });
    expect(find(id)?.publishedAt).toBeUndefined();
  });
  it("trims the name", () => {
    expect(find(designer.create("  Padded  "))?.name).toBe("Padded");
  });
  it("rejects a blank or whitespace-only name and adds nothing", () => {
    expect(() => designer.create("")).toThrow("Rubric name is required");
    expect(() => designer.create("   ")).toThrow("Rubric name is required");
    expect(getDB().rubrics).toHaveLength(0);
  });
  it("gives every rubric its own id", () => {
    expect(designer.create("A")).not.toBe(designer.create("B"));
  });
});

describe("designer.addQuestion", () => {
  it("adds a question to the chosen section with its five explanations", () => {
    const r = makeRubric();
    resetDB({ rubrics: [r] });
    designer.addQuestion(r.id, REPLICATION, input("Were experiments replicated?"));
    const [q] = find(r.id)!.questions;
    expect(q.section).toBe(REPLICATION);
    expect(q.text).toBe("Were experiments replicated?");
    expect(q.explanations).toEqual(filledExplanations());
    expect(q.id).toBeTruthy();
  });
  it("appends rather than replaces", () => {
    const r = makeRubric({ questions: [makeQuestion({ id: "old" })] });
    resetDB({ rubrics: [r] });
    designer.addQuestion(r.id, INTRO, input());
    expect(find(r.id)!.questions.map((q) => q.id)[0]).toBe("old");
    expect(find(r.id)!.questions).toHaveLength(2);
  });
  it("trims the question text and rejects blank text", () => {
    const r = makeRubric();
    resetDB({ rubrics: [r] });
    designer.addQuestion(r.id, INTRO, input("  Padded?  "));
    expect(find(r.id)!.questions[0].text).toBe("Padded?");
    expect(() => designer.addQuestion(r.id, INTRO, input("  "))).toThrow("Question text is required");
    expect(find(r.id)!.questions).toHaveLength(1);
  });
  it("fails for an unknown rubric", () => {
    expect(() => designer.addQuestion("missing", INTRO, input())).toThrow("Rubric not found");
  });
  it("is not allowed once the rubric is published", () => {
    const r = makePublishedRubric();
    resetDB({ rubrics: [r] });
    expect(() => designer.addQuestion(r.id, INTRO, input())).toThrow("Published rubrics can no longer be edited");
  });
  it("only changes the targeted rubric", () => {
    const a = makeRubric(); const b = makeRubric();
    resetDB({ rubrics: [a, b] });
    designer.addQuestion(a.id, INTRO, input());
    expect(find(b.id)!.questions).toHaveLength(0);
  });
});

describe("designer.editQuestion", () => {
  const q1 = makeQuestion({ id: "q1", section: REPLICATION, text: "Old text" });
  const q2 = makeQuestion({ id: "q2", text: "Untouched" });
  const setup = () => { const r = makeRubric({ questions: [q1, q2] }); resetDB({ rubrics: [r] }); return r; };

  it("updates the text and explanations of that question only", () => {
    const r = setup();
    const explanations = { ...filledExplanations(), 5: "New five" };
    designer.editQuestion(r.id, "q1", { text: "New text", explanations });
    const [a, b] = find(r.id)!.questions;
    expect(a).toMatchObject({ id: "q1", section: REPLICATION, text: "New text" });
    expect(a.explanations[5]).toBe("New five");
    expect(b).toEqual(q2);
  });
  it("rejects blank text and keeps the old question", () => {
    const r = setup();
    expect(() => designer.editQuestion(r.id, "q1", input(" "))).toThrow("Question text is required");
    expect(find(r.id)!.questions[0].text).toBe("Old text");
  });
  it("is not allowed once the rubric is published", () => {
    const r = makePublishedRubric({ questions: [q1] });
    resetDB({ rubrics: [r] });
    expect(() => designer.editQuestion(r.id, "q1", input())).toThrow("Published rubrics can no longer be edited");
  });
  it.todo("rejects an unknown question id (currently it is silently ignored)");
});

describe("designer.deleteQuestion", () => {
  it("removes only the chosen question", () => {
    const r = makeRubric({ questions: [makeQuestion({ id: "a" }), makeQuestion({ id: "b" })] });
    resetDB({ rubrics: [r] });
    designer.deleteQuestion(r.id, "a");
    expect(find(r.id)!.questions.map((q) => q.id)).toEqual(["b"]);
  });
  it("is not allowed once the rubric is published", () => {
    const r = makePublishedRubric();
    resetDB({ rubrics: [r] });
    expect(() => designer.deleteQuestion(r.id, r.questions[0].id)).toThrow("Published rubrics can no longer be edited");
    expect(find(r.id)!.questions).toHaveLength(2);
  });
});

describe("designer.edit", () => {
  const setup = () => { const r = makeRubric(); resetDB({ rubrics: [r] }); return r; };

  it("changes the name and both thresholds", () => {
    const r = setup();
    designer.edit(r.id, { name: "Renamed", lowThreshold: 10, highThreshold: 20 });
    expect(find(r.id)).toMatchObject({ name: "Renamed", lowThreshold: 10, highThreshold: 20 });
  });
  it("trims the name", () => {
    const r = setup();
    designer.edit(r.id, { name: "  Trim me ", lowThreshold: 1, highThreshold: 2 });
    expect(find(r.id)!.name).toBe("Trim me");
  });
  it("accepts equal thresholds", () => {
    const r = setup();
    designer.edit(r.id, { name: "Same", lowThreshold: 5, highThreshold: 5 });
    expect(find(r.id)).toMatchObject({ lowThreshold: 5, highThreshold: 5 });
  });
  it("rejects a blank name", () => {
    const r = setup();
    expect(() => designer.edit(r.id, { name: " ", lowThreshold: 1, highThreshold: 2 })).toThrow("Rubric name is required");
  });
  it("rejects negative or non-numeric thresholds", () => {
    const r = setup();
    expect(() => designer.edit(r.id, { name: "X", lowThreshold: -1, highThreshold: 2 })).toThrow("Thresholds must be numbers");
    expect(() => designer.edit(r.id, { name: "X", lowThreshold: 1, highThreshold: Number.NaN })).toThrow("Thresholds must be numbers");
  });
  it("rejects a low threshold above the high threshold", () => {
    const r = setup();
    expect(() => designer.edit(r.id, { name: "X", lowThreshold: 9, highThreshold: 3 })).toThrow("low threshold cannot be above the high threshold");
    expect(find(r.id)!.lowThreshold).toBe(3);
  });
  it("is not allowed once the rubric is published", () => {
    const r = makePublishedRubric();
    resetDB({ rubrics: [r] });
    expect(() => designer.edit(r.id, { name: "X", lowThreshold: 1, highThreshold: 2 })).toThrow("Published rubrics can no longer be edited");
  });
});

describe("designer.publish", () => {
  const publishable = () => makeRubric({ questions: [makeQuestion()], lowThreshold: 2, highThreshold: 4 });

  it("publishes a valid draft and records the publication date", () => {
    const r = publishable();
    resetDB({ rubrics: [r] });
    const before = Date.now();
    designer.publish(r.id);
    const after = Date.now();
    const published = find(r.id)!;
    expect(published.status).toBe("published");
    const stamp = Date.parse(published.publishedAt!);
    expect(stamp).toBeGreaterThanOrEqual(before);
    expect(stamp).toBeLessThanOrEqual(after);
  });
  it("requires at least one question", () => {
    const r = makeRubric();
    resetDB({ rubrics: [r] });
    expect(() => designer.publish(r.id)).toThrow("Add at least one question before publishing");
    expect(find(r.id)!.status).toBe("draft");
  });
  it("rejects a high threshold above the maximum score", () => {
    const r = makeRubric({ questions: [makeQuestion()], highThreshold: 6 });
    resetDB({ rubrics: [r] });
    expect(() => designer.publish(r.id)).toThrow("The high threshold exceeds the maximum score (5)");
  });
  it("accepts a high threshold equal to the maximum score", () => {
    const r = makeRubric({ questions: [makeQuestion()], lowThreshold: 2, highThreshold: 5 });
    resetDB({ rubrics: [r] });
    designer.publish(r.id);
    expect(find(r.id)!.status).toBe("published");
  });
  it("rejects a question with a blank or whitespace-only explanation", () => {
    const q = makeQuestion({ explanations: { ...filledExplanations(), 3: "   " } });
    const r = makeRubric({ questions: [q], highThreshold: 4 });
    resetDB({ rubrics: [r] });
    expect(() => designer.publish(r.id)).toThrow("Every question needs an explanation for each rating from 5 to 1");
    const blank = makeRubric({ questions: [makeQuestion({ explanations: blankExplanations() })], highThreshold: 4 });
    resetDB({ rubrics: [blank] });
    expect(() => designer.publish(blank.id)).toThrow("Every question needs an explanation");
  });
  it("cannot be repeated on an already published rubric", () => {
    const r = makePublishedRubric();
    resetDB({ rubrics: [r] });
    expect(() => designer.publish(r.id)).toThrow("Published rubrics can no longer be edited");
  });
  it("leaves the database untouched when publishing fails", () => {
    const r = makeRubric();
    resetDB({ rubrics: [r] });
    const before = getDB();
    expect(() => designer.publish(r.id)).toThrow();
    expect(getDB()).toBe(before);
  });
  it("blocks a brand-new rubric until its default thresholds (40/55) fit the question count", () => {
    const id = designer.create("New");
    designer.addQuestion(id, INTRO, input());
    expect(() => designer.publish(id)).toThrow("exceeds the maximum score (5)");
    designer.edit(id, { name: "New", lowThreshold: 2, highThreshold: 5 });
    designer.publish(id);
    expect(find(id)!.status).toBe("published");
  });
});

describe("designer.remove", () => {
  it("deletes a draft and keeps other rubrics", () => {
    const a = makeRubric(); const b = makeRubric();
    resetDB({ rubrics: [a, b] });
    designer.remove(a.id);
    expect(getDB().rubrics.map((r) => r.id)).toEqual([b.id]);
  });
  it("never deletes a published or deprecated rubric", () => {
    const pub = makePublishedRubric();
    const dep = makePublishedRubric({ status: "deprecated" });
    resetDB({ rubrics: [pub, dep] });
    expect(() => designer.remove(pub.id)).toThrow("Once published, a rubric cannot be deleted");
    expect(() => designer.remove(dep.id)).toThrow("Once published, a rubric cannot be deleted");
    expect(getDB().rubrics).toHaveLength(2);
  });
  it("fails for an unknown id", () => {
    expect(() => designer.remove("missing")).toThrow("Rubric not found");
  });
});

describe("designer.deprecate", () => {
  it("marks a published rubric deprecated and records date and replacement", () => {
    const old = makePublishedRubric(); const next = makePublishedRubric();
    resetDB({ rubrics: [old, next] });
    designer.deprecate(old.id, next.id);
    expect(find(old.id)).toMatchObject({ status: "deprecated", replacedBy: next.id });
    expect(Number.isNaN(Date.parse(find(old.id)!.deprecatedAt ?? ""))).toBe(false);
    expect(find(next.id)!.status).toBe("published");
  });
  it("keeps the deprecated rubric in the system", () => {
    const old = makePublishedRubric(); const next = makePublishedRubric();
    resetDB({ rubrics: [old, next] });
    designer.deprecate(old.id, next.id);
    expect(getDB().rubrics).toHaveLength(2);
  });
  it("only applies to published rubrics", () => {
    const draft = makeRubric(); const next = makePublishedRubric();
    const dep = makePublishedRubric({ status: "deprecated" });
    resetDB({ rubrics: [draft, dep, next] });
    expect(() => designer.deprecate(draft.id, next.id)).toThrow("Only published rubrics can be deprecated");
    expect(() => designer.deprecate(dep.id, next.id)).toThrow("Only published rubrics can be deprecated");
  });
  it("needs a different, published replacement", () => {
    const old = makePublishedRubric(); const draft = makeRubric(); const dep = makePublishedRubric({ status: "deprecated" });
    resetDB({ rubrics: [old, draft, dep] });
    const msg = "Choose a different published rubric as the replacement";
    expect(() => designer.deprecate(old.id, old.id)).toThrow(msg);
    expect(() => designer.deprecate(old.id, draft.id)).toThrow(msg);
    expect(() => designer.deprecate(old.id, dep.id)).toThrow(msg);
    expect(() => designer.deprecate(old.id, "missing")).toThrow(msg);
    expect(find(old.id)!.status).toBe("published");
  });
  it("fails for an unknown rubric", () => {
    expect(() => designer.deprecate("missing", "other")).toThrow("Rubric not found");
  });
});

describe("designer.duplicate", () => {
  it("creates an editable draft copy named '<name> (copy)'", () => {
    const r = makePublishedRubric({ name: "Original", deprecatedAt: "2026-02-01T00:00:00.000Z", replacedBy: "x" });
    resetDB({ rubrics: [r] });
    const copyId = designer.duplicate(r.id);
    const copy = find(copyId)!;
    expect(copyId).not.toBe(r.id);
    expect(copy).toMatchObject({ name: "Original (copy)", status: "draft", lowThreshold: r.lowThreshold, highThreshold: r.highThreshold });
    expect(copy.publishedAt).toBeUndefined();
    expect(copy.deprecatedAt).toBeUndefined();
    expect(copy.replacedBy).toBeUndefined();
  });
  it("copies questions with new ids and independent explanations", () => {
    const r = makePublishedRubric();
    resetDB({ rubrics: [r] });
    const copy = find(designer.duplicate(r.id))!;
    expect(copy.questions.map((q) => q.text)).toEqual(r.questions.map((q) => q.text));
    copy.questions.forEach((q, i) => {
      expect(q.id).not.toBe(r.questions[i].id);
      expect(q.explanations).toEqual(r.questions[i].explanations);
      expect(q.explanations).not.toBe(r.questions[i].explanations);
    });
  });
  it("leaves the original untouched and lets the copy be edited", () => {
    const r = makePublishedRubric();
    resetDB({ rubrics: [r] });
    const copyId = designer.duplicate(r.id);
    designer.addQuestion(copyId, INTRO, input("Extra?"));
    expect(find(copyId)!.questions).toHaveLength(3);
    expect(find(r.id)).toEqual(r);
  });
  it("fails for an unknown rubric", () => {
    expect(() => designer.duplicate("missing")).toThrow("Rubric not found");
  });
});

describe("designer.blank", () => {
  it("returns blank explanations for a new question form", () => {
    expect(designer.blank()).toEqual(blankExplanations());
  });
});
