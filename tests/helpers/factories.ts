import { SECTIONS, type Assignment, type Issue, type Journal, type Paper, type Question, type Rating, type Rubric } from "@/entities/types";

export const [INTRO, MATERIALS, METHODS, REPLICATION, REPORTING] = SECTIONS;

let counter = 0;
export const nextId = (prefix = "id") => `${prefix}-${++counter}`;

export const filledExplanations = (): Record<Rating, string> => ({
  5: "Fully met", 4: "Mostly met", 3: "Partial", 2: "Largely unmet", 1: "Not reported",
});

export const makeQuestion = (o: Partial<Question> = {}): Question => ({
  id: nextId("q"), 
  section: INTRO, 
  text: "Is the question clear?", 
  explanations: filledExplanations(), 
  ...o,
});

export const makeRubric = (o: Partial<Rubric> = {}): Rubric => ({
  id: nextId("r"), 
  name: "Sample rubric", 
  questions: [], 
  lowThreshold: 3, 
  highThreshold: 8, 
  status: "draft", ...o,
});

export const makePublishedRubric = (o: Partial<Rubric> = {}): Rubric =>
  makeRubric({
    status: "published",
    publishedAt: "2026-01-15T10:00:00.000Z",
    questions: [makeQuestion(), makeQuestion({ section: REPLICATION, text: "Were experiments replicated?" })],
    ...o,
  });

export const makeJournal = (o: Partial<Journal> = {}): Journal => ({
  id: nextId("j"), 
  name: "Plant Journal", 
  status: "active", 
  adoptedRubricIds: [], 
  ...o,
});

export const makeIssue = (o: Partial<Issue> = {}): Issue => ({
  id: nextId("i"), 
  journalId: "j-none", 
  volume: 3, 
  number: 2, 
  ...o,
});

export const makePaper = (o: Partial<Paper> = {}): Paper => ({
  id: nextId("p"), 
  issueId: "i-none", 
  title: "Paper title", 
  authors: "A. Author", 
  rubricId: "r-none", 
  ...o,
});

export const makeAssignment = (o: Partial<Assignment> = {}): Assignment => ({
  id: nextId("a"), 
  paperId: "p-none", 
  email: "rev@example.org", 
  deadline: "2026-12-31", 
  status: "assigned", 
  answers: {}, 
  ...o,
});
