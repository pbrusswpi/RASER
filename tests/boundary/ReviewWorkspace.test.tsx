import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReviewWorkspace } from "@/boundary/ReviewWorkspace";
import { reviewer } from "@/control/controllers";
import type { Assignment } from "@/entities/types";
import { makeAssignment, makePaper, makePublishedRubric } from "../helpers/factories";

// This file contains the unit tests for use cases associated with the Reviewer
// Access Rubric
// Update Answer
// Complete Review

vi.mock("@/control/controllers", () => ({ reviewer: { updateAnswer: vi.fn(), complete: vi.fn() } }));

const rubric = makePublishedRubric({ name: "In Vitro Rubric", lowThreshold: 3, highThreshold: 8 });
const [q1, q2] = rubric.questions;
const paper = makePaper({ title: "Growth in vitro", authors: "A. One" });

const renderWorkspace = (assignment: Assignment) =>
  render(<ReviewWorkspace assignment={assignment} rubric={rubric} paper={paper} journalName="Plant Journal" volume={4} number={2} />);

const answered = (status: Assignment["status"] = "in_progress") =>
  makeAssignment({ id: "a1", status, answers: { [q1.id]: { rating: 5, text: "Clear" }, [q2.id]: { rating: 4, text: "Mostly" } } });

beforeEach(() => {
  vi.mocked(reviewer.updateAnswer).mockReset();
  vi.mocked(reviewer.complete).mockReset();
});

describe("ReviewWorkspace header and progress", () => {
  it("shows the paper, journal issue and rubric", () => {
    renderWorkspace(makeAssignment());
    
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Growth in vitro");
    expect(screen.getByText(/Vol\. 4 No\. 2/)).toBeInTheDocument();
    expect(screen.getByText("In Vitro Rubric")).toBeInTheDocument();
  });

  it("reports progress and the score so far", () => {
    renderWorkspace(makeAssignment({ answers: { [q1.id]: { rating: 4, text: "ok" } } }));
    expect(screen.getByText(/1 of 2 questions answered\. Score so far: 4 \/ 10 \(Moderate quality\)/)).toBeInTheDocument();
  });

  it("shows saved answers and marks the rest as not answered", () => {
    renderWorkspace(makeAssignment({ answers: { [q1.id]: { rating: 4, text: "Minor gap" } } }));
    
    expect(screen.getByText("Minor gap")).toBeInTheDocument();
    expect(screen.getByText("Not answered yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Update answer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Answer" })).toBeInTheDocument();
  });
});

describe("ReviewWorkspace answering", () => {
  it("lets only one question be edited at a time", async () => {
    const user = userEvent.setup();
    
    renderWorkspace(makeAssignment());
    
    const [first] = screen.getAllByRole("button", { name: "Answer" });
    
    await user.click(first);
    expect(screen.getByRole("button", { name: "Save answer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Answer" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Complete review" })).toBeDisabled();
  });

  it("saves the chosen rating and explanation for that question", async () => {
    const user = userEvent.setup();
    
    renderWorkspace(makeAssignment({ id: "a1" }));
    
    await user.click(screen.getAllByRole("button", { name: "Answer" })[0]);
    await user.click(screen.getAllByRole("radio")[1]); // radios run 5, 4, 3, 2, 1
    await user.type(screen.getByRole("textbox"), "Minor gap in sourcing");
    await user.click(screen.getByRole("button", { name: "Save answer" }));
    
    expect(reviewer.updateAnswer).toHaveBeenCalledWith("a1", q1.id, 4, "Minor gap in sourcing");
    expect(screen.queryByRole("button", { name: "Save answer" })).not.toBeInTheDocument();
  });

  it("asks for a rating before saving", async () => {
    const user = userEvent.setup();
    
    renderWorkspace(makeAssignment());
    
    await user.click(screen.getAllByRole("button", { name: "Answer" })[0]);
    await user.type(screen.getByRole("textbox"), "No rating chosen");
    await user.click(screen.getByRole("button", { name: "Save answer" }));
    
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a rating from 1 to 5");
    expect(reviewer.updateAnswer).not.toHaveBeenCalled();
  });

  it("shows an error from the controller and stays in edit mode", async () => {
    const user = userEvent.setup();
    
    vi.mocked(reviewer.updateAnswer).mockImplementationOnce(() => { 
      throw new Error("An explanation is required"); 
    });
    
    renderWorkspace(makeAssignment());
    
    await user.click(screen.getAllByRole("button", { name: "Answer" })[0]);
    await user.click(screen.getAllByRole("radio")[0]);
    await user.click(screen.getByRole("button", { name: "Save answer" }));
    
    expect(screen.getByRole("alert")).toHaveTextContent("An explanation is required");
    expect(screen.getByRole("button", { name: "Save answer" })).toBeInTheDocument();
  });

  it("pre-fills the form when updating an existing answer", async () => {
    const user = userEvent.setup();
    
    renderWorkspace(makeAssignment({ 
      answers: { [q1.id]: { rating: 4, text: "Minor gap" } } 
    }));
    
    await user.click(screen.getByRole("button", { name: "Update answer" }));
    
    expect(screen.getAllByRole("radio")[1]).toBeChecked();
    expect(screen.getByRole("textbox")).toHaveValue("Minor gap");
  });

  it("cancel closes the form without saving", async () => {
    const user = userEvent.setup();
    
    renderWorkspace(makeAssignment());
    
    await user.click(screen.getAllByRole("button", { name: "Answer" })[0]);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    
    expect(screen.queryByRole("button", { name: "Save answer" })).not.toBeInTheDocument();
    expect(reviewer.updateAnswer).not.toHaveBeenCalled();
  });
});

describe("ReviewWorkspace completing", () => {
  it("keeps Complete review disabled until every question is answered", () => {
    renderWorkspace(makeAssignment({ answers: { [q1.id]: { rating: 4, text: "ok" } } }));
    
    expect(screen.getByRole("button", { name: "Complete review" })).toBeDisabled();
    expect(screen.getByText("Answer every question to complete.")).toBeInTheDocument();
  });

  it("completes after the reviewer confirms", async () => {
    const user = userEvent.setup();
    
    vi.spyOn(window, "confirm").mockReturnValue(true);
    
    renderWorkspace(answered());
    
    await user.click(screen.getByRole("button", { name: "Complete review" }));
    
    expect(reviewer.complete).toHaveBeenCalledWith("a1");
  });

  it("does nothing if the reviewer declines the confirmation", async () => {
    const user = userEvent.setup();
    
    vi.spyOn(window, "confirm").mockReturnValue(false);
    
    renderWorkspace(answered());
    
    await user.click(screen.getByRole("button", { name: "Complete review" }));
    
    expect(reviewer.complete).not.toHaveBeenCalled();
  });
});

describe("ReviewWorkspace after completion", () => {
  it("is read-only: no answer buttons and no Complete button", () => {
    renderWorkspace(answered("completed"));
    
    expect(screen.queryByRole("button", { name: /answer/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Complete review" })).not.toBeInTheDocument();
  });

  it("shows the formatted ASCII review to paste into another system", () => {
    renderWorkspace(answered("completed"));
    
    expect(screen.getByRole("heading", { name: "Your review" })).toBeInTheDocument();
    
    const pre = document.querySelector("pre.ascii") as HTMLElement;
    
    expect(pre.textContent).toContain("RASER REVIEW");
    expect(pre.textContent).toContain("Score   : 9 / 10 (High quality)");
  });

  it("copies the review text to the clipboard", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    
    renderWorkspace(answered("completed"));
    
    await user.click(screen.getByRole("button", { name: "Copy to clipboard" }));
    
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain("RASER REVIEW");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });
});
