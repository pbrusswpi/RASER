import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PaperRow } from "@/boundary/PaperRow";
import { editor } from "@/control/controllers";
import type { Assignment } from "@/entities/types";
import { makeAssignment, makePaper, makePublishedRubric } from "../helpers/factories";

// This file handles unit tests for use cases associated with the editor:
// Add Paper
// Withdraw Paper
// Assign Reviewer
// Unassign Reviewer
// Generate RubricURL
// Close Paper
// Read Review

vi.mock("@/control/controllers", () => ({
  editor: { withdrawPaper: vi.fn(), closePaper: vi.fn(), generateAccess: vi.fn(), unassignReviewer: vi.fn(), assignReviewer: vi.fn() },
}));

const rubric = makePublishedRubric({ name: "In Vitro Rubric", lowThreshold: 3, highThreshold: 8 });
const [q1, q2] = rubric.questions;
const paper = makePaper({ title: "Paper title", authors: "A. Author" });

const renderRow = (assignments: Assignment[] = [], withRubric = true) =>
  render(<PaperRow paper={paper} rubric={withRubric ? rubric : undefined} assignments={assignments} journalName="Plant Journal" volume={3} number={2} />);

const completed = (id = "done") =>
  makeAssignment({ id, status: "completed", answers: { [q1.id]: { rating: 5, text: "Clear" }, [q2.id]: { rating: 4, text: "Mostly" } } });

beforeEach(() => {
  for (const fn of Object.values(editor)) 
    vi.mocked(fn).mockReset();
});

describe("PaperRow paper details", () => {
  it("shows title, authors and the rubric name", () => {
    renderRow();
    expect(screen.getByRole("heading", { name: "Paper title" })).toBeInTheDocument();
    expect(screen.getByText(/A\. Author · Rubric: In Vitro Rubric/)).toBeInTheDocument();
  });

  it("says the rubric is missing when it cannot be found", () => {
    renderRow([], false);
    expect(screen.getByText(/Rubric: missing/)).toBeInTheDocument();
  });
});

describe("PaperRow withdraw and close", () => {
  it("offers Withdraw paper only while there are no reviewers", async () => {
    const user = userEvent.setup();
    
    renderRow();
    
    await user.click(screen.getByRole("button", { name: "Withdraw paper" }));
    
    expect(editor.withdrawPaper).toHaveBeenCalledWith(paper.id);
  });

  it("hides Withdraw paper once a reviewer is assigned", () => {
    renderRow([makeAssignment()]);
    
    expect(screen.queryByRole("button", { name: "Withdraw paper" })).not.toBeInTheDocument();
  });

  it("offers Close paper only when every review is completed", async () => {
    const user = userEvent.setup();
    
    renderRow([completed("a"), completed("b")]);
    
    await user.click(screen.getByRole("button", { name: "Close paper" }));
    
    expect(editor.closePaper).toHaveBeenCalledWith(paper.id);
  });

  it("hides Close paper while any review is unfinished", () => {
    renderRow([completed(), makeAssignment({ status: "in_progress" })]);
    
    expect(screen.queryByRole("button", { name: "Close paper" })).not.toBeInTheDocument();
  });

  it("shows a controller error in an alert", async () => {
    const user = userEvent.setup();
    
    vi.mocked(editor.withdrawPaper).mockImplementationOnce(() => { throw new Error("Cannot withdraw"); });
    
    renderRow();
    
    await user.click(screen.getByRole("button", { name: "Withdraw paper" }));
    
    expect(screen.getByRole("alert")).toHaveTextContent("Cannot withdraw");
  });
});

describe("PaperRow reviewers and access", () => {
  it("lists each reviewer with status and deadline", () => {
    renderRow([makeAssignment({ email: "rev@example.org", status: "in_progress" })]);
    
    expect(screen.getByText(/rev@example\.org/)).toBeInTheDocument();
    expect(screen.getByText("in progress")).toBeInTheDocument();
  });

  it("generates the link and PIN for an unfinished review", async () => {
    const user = userEvent.setup();
    
    renderRow([makeAssignment({ id: "a1" })]);
    
    await user.click(screen.getByRole("button", { name: "Generate link and PIN" }));
    
    expect(editor.generateAccess).toHaveBeenCalledWith("a1");
  });

  it("unassigns an unfinished reviewer", async () => {
    const user = userEvent.setup();
    
    renderRow([makeAssignment({ id: "a1" })]);
    
    await user.click(screen.getByRole("button", { name: "Unassign" }));
    
    expect(editor.unassignReviewer).toHaveBeenCalledWith("a1");
  });

  it("shows the unique link, the PIN and email buttons once access exists", () => {
    const link = `${window.location.origin}/review/tok-1`;
    
    renderRow([makeAssignment({ token: "tok-1", pin: "482913" })]);
    
    expect(screen.getByRole("link", { name: link })).toHaveAttribute("href", link);
    expect(screen.getByText("482913")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Regenerate link and PIN" })).toBeInTheDocument();
    
    const subject = encodeURIComponent("Review request: Paper title");
    
    expect(screen.getByRole("link", { name: "Email link" })).toHaveAttribute(
      "href",
      `mailto:rev@example.org?subject=${subject}&body=${encodeURIComponent(`Please complete your review here: ${link}`)}`,
    );
    expect(screen.getByRole("link", { name: "Email PIN" })).toHaveAttribute(
      "href",
      `mailto:rev@example.org?subject=${subject}&body=${encodeURIComponent("Your PIN: 482913")}`,
    );
  });

  it("offers no access or unassign actions for a completed review", () => {
    renderRow([completed()]);
    
    expect(screen.queryByRole("button", { name: /link and PIN/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Unassign" })).not.toBeInTheDocument();
  });
});

describe("PaperRow reading reviews", () => {
  it("reveals the completed review and its score, and can hide it again", async () => {
    const user = userEvent.setup();
    
    renderRow([completed()]);
    
    expect(document.querySelector("pre.ascii")).toBeNull();
    
    await user.click(screen.getByRole("button", { name: "Read review" }));
    
    expect(screen.getByText(/^Score 9 \/ 10 \(High quality\)/)).toBeInTheDocument();
    expect((document.querySelector("pre.ascii") as HTMLElement).textContent).toContain("RASER REVIEW");
    
    await user.click(screen.getByRole("button", { name: "Hide review" }));
    
    expect(document.querySelector("pre.ascii")).toBeNull();
  });

  it("has no Read review button until the review is completed", () => {
    renderRow([makeAssignment({ status: "in_progress" })]);
    expect(screen.queryByRole("button", { name: "Read review" })).not.toBeInTheDocument();
  });
});

describe("PaperRow assign reviewer form", () => {
  it("submits the email and deadline, then clears the email", async () => {
    const user = userEvent.setup();
    
    renderRow();
    
    await user.type(screen.getByLabelText("Reviewer email"), "new@example.org");
    
    fireEvent.change(screen.getByLabelText("Review deadline"), { target: { value: "2026-12-31" } });
    
    await user.click(screen.getByRole("button", { name: "Assign reviewer" }));
    
    expect(editor.assignReviewer).toHaveBeenCalledWith(paper.id, "new@example.org", "2026-12-31");
    expect(screen.getByLabelText("Reviewer email")).toHaveValue("");
  });

  it("shows the controller error and keeps what was typed", async () => {
    const user = userEvent.setup();
    
    vi.mocked(editor.assignReviewer).mockImplementationOnce(() => { throw new Error("Set a review deadline"); });
    
    renderRow();
    
    await user.type(screen.getByLabelText("Reviewer email"), "new@example.org");
    await user.click(screen.getByRole("button", { name: "Assign reviewer" }));
    
    expect(await screen.findByRole("alert")).toHaveTextContent("Set a review deadline");
    expect(screen.getByLabelText("Reviewer email")).toHaveValue("new@example.org");
  });
});
