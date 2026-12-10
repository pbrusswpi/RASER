import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RubricView } from "@/boundary/RubricView";
import { SECTIONS, blankExplanations } from "@/entities/types";
import { INTRO, REPLICATION, makePublishedRubric, makeQuestion, makeRubric } from "../helpers/factories";

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

describe("RubricView", () => {
  const rubric = makePublishedRubric({ name: "In Vitro Rubric", lowThreshold: 3, highThreshold: 8 });

  it("shows the name, status, maximum score and thresholds", () => {
    render(<RubricView rubric={rubric} />);
    
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("In Vitro Rubric");
    expect(screen.getByText("published")).toBeInTheDocument();
    expect(screen.getByText("Maximum score").nextElementSibling).toHaveTextContent("10");
    expect(screen.getByText("Low quality below").nextElementSibling).toHaveTextContent("3");
    expect(screen.getByText("High quality from").nextElementSibling).toHaveTextContent("8");
  });

  it("shows the publication date and a dash for the missing deprecation date", () => {
    render(<RubricView rubric={rubric} />);
    
    expect(screen.getByText("Published").nextElementSibling).toHaveTextContent(new Date(rubric.publishedAt!).toLocaleDateString());
    expect(screen.getByText("Deprecated").nextElementSibling).toHaveTextContent("—");
  });

  it("lists all five fixed sections and marks the empty ones", () => {
    render(<RubricView rubric={rubric} />);
    
    for (const s of SECTIONS) 
      expect(screen.getByRole("heading", { level: 2, name: s })).toBeInTheDocument();
    
    expect(screen.getAllByText("No questions in this section.")).toHaveLength(3);
  });

  it("numbers questions across sections and shows all five rating explanations", () => {
    render(<RubricView rubric={rubric} />);
    
    expect(screen.getByText(/^1\. Is the question clear\?/)).toBeInTheDocument();
    expect(screen.getByText(/^2\. Were experiments replicated\?/)).toBeInTheDocument();
    
    const panel = screen.getByText(/^1\. Is the question clear\?/).closest(".panel") as HTMLElement;
    expect(within(panel).getByText("5 – Yes, fully met")).toBeInTheDocument();
    expect(within(panel).getByText("1 – No / not reported")).toBeInTheDocument();
    expect(within(panel).getByText("Fully met")).toBeInTheDocument();
  });

  it("numbers by section order even when questions were added out of order", () => {
    const r = makeRubric({ questions: [makeQuestion({ section: REPLICATION, text: "Rep" }), makeQuestion({ section: INTRO, text: "Intro" })] });
    
    render(<RubricView rubric={r} />);
    expect(screen.getByText(/^1\. Intro/)).toBeInTheDocument();
    expect(screen.getByText(/^2\. Rep/)).toBeInTheDocument();
  });

  it("shows a dash for a blank explanation", () => {
    const r = makeRubric({ questions: [makeQuestion({ explanations: blankExplanations() })] });
    render(<RubricView rubric={r} />);
    
    const panel = screen.getByText(/^1\. /).closest(".panel") as HTMLElement;
    expect(within(panel).getAllByText("—")).toHaveLength(5);
  });

  it("does not show a deprecation notice for a published rubric", () => {
    render(<RubricView rubric={rubric} />);
    expect(screen.queryByText(/is deprecated/)).not.toBeInTheDocument();
  });

  it("tells users which rubric replaces a deprecated one", () => {
    const next = makePublishedRubric({ id: "new-id", name: "Newer Rubric" });
    
    const old = makePublishedRubric({ 
      status: "deprecated", 
      replacedBy: "new-id" 
    });

    render(<RubricView rubric={old} replacement={next} />);
    expect(screen.getByText(/This rubric is deprecated\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Newer Rubric" })).toHaveAttribute("href", "/rubrics/new-id");
  });
  
  it("falls back to generic advice when the replacement is unknown", () => {
    render(<RubricView rubric={makePublishedRubric({ status: "deprecated" })} />);
    
    expect(screen.getByText(/Use a newer published rubric\./)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
