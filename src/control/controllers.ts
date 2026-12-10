"use client";
import { update, refresh, type DB } from "./store";
import { blankExplanations, maxScore, orderedQuestions, type Question, type Rating, type Rubric, type Section } from "@/entities/types";
import { api } from "./api";

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

function must<T>(x: T | undefined, msg: string): T { 
  if (x === undefined) {
    throw new Error(msg);
  }
  return x; 
}

const need = (v: string, label: string) => { 
  if (!v.trim()) {
    throw new Error(`${label} is required`);
  }
  return v.trim(); 
};

function patchDraft(db: DB, id: string, fn: (r: Rubric) => Rubric): DB {
  const r = must(db.rubrics.find(
    (x) => x.id === id), "Rubric not found");
  if (r.status !== "draft") {
    throw new Error("Published rubrics can no longer be edited");
  }
  return { 
    ...db, 
    rubrics: db.rubrics.map(
      (x) => (x.id === id ? fn(r) : x)
    ) 
  };
}

export interface QuestionInput { 
  text: string; 
  explanations: Record<Rating, string> 
}

// ── Rubric Designer ──────────────────────────────────────────────
export const designer = {
  async create(name: string): Promise<string> {
    const n = need(name, "Rubric name");
    const { id } = await api<{ id: string }>("rubric/create", { name: n });
    await refresh();
    return id;
  },

  async remove(id: string): Promise<void> {
    await api("rubric/delete", { id });
    await refresh();
  },

  async edit(id: string, p: { name: string; lowThreshold: number; highThreshold: number }): Promise<void> {
    const name = need(p.name, "Rubric name");
    if (!(p.lowThreshold >= 0) || !(p.highThreshold >= 0))
      throw new Error("Thresholds must be numbers");
    if (p.lowThreshold > p.highThreshold)
      throw new Error("The low threshold cannot be above the high threshold");
    await api("rubric/edit", { id, name, low_threshold: p.lowThreshold, high_threshold: p.highThreshold });
    await refresh();
  },

  
  async addQuestion(id: string, section: Section, input: QuestionInput): Promise<void> {
    const text = need(input.text, "Question text");
    await api("question/add", { rubricId: id, section, text, explanations: input.explanations });
    await refresh();
  },
  
  async editQuestion(id: string, qid: string, input: QuestionInput): Promise<void> {
    const text = need(input.text, "Question text");
    await api("question/edit", { rubricId: id, questionId: qid, text, explanations: input.explanations });
    await refresh();   
  },

  async deleteQuestion(id: string, qid: string): Promise<void> {
    await api("question/delete", { rubricId: id, questionId: qid });
    await refresh();
  },

  async publish(id: string): Promise<void> {
    await api("rubric/publish", { id });
    await refresh();
  },

  async deprecate(id: string, replacedBy: string): Promise<void> {
    await api("rubric/deprecate", { id, replacedBy });
    await refresh();
  },

  async duplicate(id: string): Promise<string> {
    const { id: copyId } = await api<{ id: string }>("rubric/duplicate", { id });
    await refresh();
    return copyId;
  },
  blank: blankExplanations,

};

// ── Journal Editor ───────────────────────────────────────────────
const paperHasReviewers = (db: DB, paperId: string) => 
  db.assignments.some(
    (a) => a.paperId === paperId
  );

export const editor = {
  async registerJournal(name: string): Promise<string> {
    const n = need(name, "Journal name");
    const { id } = await api<{ id: string }>("journal/register", { name: n });
    await refresh();
    return id;
  },

  async withdrawJournal(id: string): Promise<void> {
    await api("journal/withdraw", { id });
    await refresh();
  },

  async adoptRubric(journalId: string, rubricId: string): Promise<void> {
    await api("rubric/adopt", { journalId, rubricId });
    await refresh();
  },

  async createIssue(journalId: string, volume: number, number: number): Promise<void> {
    if (!Number.isInteger(volume) || volume < 1 || !Number.isInteger(number) || number < 1 || number > 12) {
      throw new Error("Volume must be 1 or more and Number must be between 1 and 12");
    }
      
    await api("issue/create", { journalId, volume, number });
    await refresh();
  },

  async deleteIssue(issueId: string): Promise<void> {
    await api("issue/delete", { issueId });
    await refresh();
  },

  async addPaper(issueId: string, title: string, authors: string, rubricId: string): Promise<void> {
    const t = need(title, "Paper title"); 
    const a = need(authors, "Authors");

    if (!rubricId) {
      throw new Error("Choose a rubric for this paper");
    }
      
    await api("paper/add", { issueId, title: t, authors: a, rubricId });
    await refresh();
  },

  async withdrawPaper(paperId: string): Promise<void> {
    await api("paper/withdraw", { paperId });
    await refresh();
  },

  async assignReviewer(paperId: string, email: string, deadline: string): Promise<void> {
    const e = need(email, "Reviewer email").toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
      throw new Error("Enter a valid email address");
    }

    if (!deadline) {
      throw new Error("Set a review deadline");
    }

    await api("review/assign", { paperId, email: e, deadline });
    await refresh();
  },

  async unassignReviewer(assignmentId: string): Promise<void> {
    await api("review/unassign", { assignmentId });
    await refresh();
  },

  /** Generate RubricURL: unique token + six-digit PIN. */
  async generateAccess(assignmentId: string): Promise<void> {
    await api("review/generate-access", { assignmentId });
    await refresh();
  },

  /** Close Paper: removes the paper, its reviews and rubric copies from the issue. */
  async closePaper(paperId: string): Promise<void> {
    await api("paper/close", { paperId });
    await refresh();
  },
};

// ── Reviewer ─────────────────────────────────────────────────────
export const reviewer = {
  async updateAnswer(assignmentId: string, questionId: string, rating: Rating, text: string): Promise<void> {
    const t = need(text, "An explanation");
    await api("review/update-answer", { assignmentId, questionId, rating, text: t });
    await refresh();
  },

  async complete(assignmentId: string): Promise<void> {
    await api("review/complete", { assignmentId });
    await refresh();
  },
};