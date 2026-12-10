import { describe, expect, it } from "vitest";
import { parseCvMarkdown, parseInline } from "../src/lib/cvPreview";

describe("parseCvMarkdown", () => {
  it("maps headings, bullets and paragraphs", () => {
    const b = parseCvMarkdown("# Name\n\n## Skills\n- Git\n### Role — Co\ntext");
    expect(b.map((x) => x.kind)).toEqual(["h1", "h2", "li", "h3", "p"]);
    expect(b[0].parts[0].text).toBe("Name");
  });
  it("marks bold runs and never treats text as HTML", () => {
    expect(parseInline("**React**, <b>x</b>")).toEqual([
      { text: "React", bold: true },
      { text: ", <b>x</b>", bold: false },
    ]);
  });
});
