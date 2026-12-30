import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StoryDialog } from "./StoryDialog";
import { stories } from "@/data/home";

const open = (id: number) => { render(<StoryDialog story={stories.find(s => s.id === id)!} onClose={() => {}} />); return screen.getByRole("dialog"); };

describe("StoryDialog", () => {
  it("draws the dance floor story's cover instead of showing a photo", () => {
    const dialog = open(14);
    expect(dialog.textContent).toContain("No photos on the dance floor");
    expect(dialog.querySelector("img")).toBeNull();
    expect(dialog.querySelector(".eh-story-form svg")).not.toBeNull();
  });
  it("keeps the picture on every other story", () => {
    const other = stories.find(s => s.id !== 14)!;
    expect(open(other.id).querySelector("img")?.getAttribute("src")).toBe(other.image);
  });
});
