// This files test the following use cases:
// Add Question
// Edit Question 
// Delete Question

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { QuestionForm } from "@/boundary/QuestionForm";
import { filledExplanations, makeQuestion } from "../helpers/factories";

// Text boxes appear in this order: the question, then the explanations for ratings 5, 4, 3, 2, 1.
const boxes = () => screen.getAllByRole("textbox") as HTMLTextAreaElement[];

describe("QuestionForm", () => {
  it("shows a question box and one explanation box per rating", () => {
    render(<QuestionForm onSave={vi.fn()} onCancel={vi.fn()} />);
    expect(boxes()).toHaveLength(6);
    expect(screen.getByText(/5 – Yes, fully met/)).toBeInTheDocument();
    expect(screen.getByText(/1 – No \/ not reported/)).toBeInTheDocument();
  });

  it("starts blank when adding a question", () => {
    render(<QuestionForm onSave={vi.fn()} onCancel={vi.fn()} />);
    for (const b of boxes()) 
      expect(b).toHaveValue("");
  });

  it("is pre-filled when editing an existing question", () => {
    const q = makeQuestion({ text: "Existing?", explanations: filledExplanations() });
    
    render(<QuestionForm initial={q} onSave={vi.fn()} onCancel={vi.fn()} />);
    
    expect(boxes().map((b) => b.value)).toEqual(["Existing?", "Fully met", "Mostly met", "Partial", "Largely unmet", "Not reported"]);
  });

  it("submits the typed text and explanations", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    
    render(<QuestionForm onSave={onSave} onCancel={vi.fn()} />);
    
    const b = boxes();
    
    await user.type(b[0], "Is it clear?");
    await user.type(b[1], "five");
    await user.type(b[2], "four");
    await user.type(b[3], "three");
    await user.type(b[4], "two");
    await user.type(b[5], "one");
    await user.click(screen.getByRole("button", { name: "Save question" }));
    
    expect(onSave).toHaveBeenCalledWith({ 
      text: "Is it clear?", 
      explanations: { 
        5: "five", 
        4: "four", 
        3: "three", 
        2: "two", 
        1: "one" } });
  });

  it("shows the error when saving is rejected", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(() => { 
      throw new Error("Question text is required"); 
    });
    
    render(<QuestionForm onSave={onSave} onCancel={vi.fn()} />);
    
    await user.click(screen.getByRole("button", { name: "Save question" }));
    
    expect(screen.getByRole("alert")).toHaveTextContent("Question text is required");
  });

  it("calls onCancel without saving", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(); 
    const onCancel = vi.fn();
    
    render(<QuestionForm onSave={onSave} onCancel={onCancel} />);
    
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });
});
