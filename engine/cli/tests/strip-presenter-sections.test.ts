import assert from "node:assert/strict";
import test from "node:test";
import { stripPresenterSections } from "../../preview-app/strip-presenter-sections.ts";

const content = [
  "## Slide 1",
  "### Content",
  "Visible body",
  "### Speaker Notes (90s)",
  "SECRET-NOTE line one",
  "SECRET-NOTE line two",
  "### Review",
  "Reviewer remark",
  "## Slide 2",
  "### Speaker Notes",
  "SECRET-NOTE tail",
].join("\n");

test("speaker notes sections are removed up to the next heading", () => {
  const out = stripPresenterSections(content);
  assert.doesNotMatch(out, /SECRET-NOTE|Speaker Notes/);
  assert.match(out, /Visible body/);
  assert.match(out, /### Review\nReviewer remark/);
  assert.match(out, /## Slide 2/);
});

test("content without presenter sections is unchanged", () => {
  assert.equal(stripPresenterSections("## A\n### Content\nbody\n"), "## A\n### Content\nbody\n");
});

test("deeper headings and rules inside notes are removed with the rest of the notes", () => {
  const out = stripPresenterSections(
    ["## Slide 1", "### Speaker Notes", "SECRET-A", "#### Aside", "SECRET-B", "###### Deep", "SECRET-C", "### Review", "kept"].join("\n"),
  );
  assert.doesNotMatch(out, /SECRET|Aside|Deep/);
  assert.match(out, /### Review\nkept/);
});

test("# and ## headings inside notes do not end the notes early", () => {
  const out = stripPresenterSections(
    ["## Slide 1", "### Speaker Notes", "SECRET-A", "# Big point", "SECRET-B", "## Backup answer", "SECRET-C", "## Slide 2", "### Content", "kept"].join("\n"),
  );
  assert.doesNotMatch(out, /SECRET|Big point|Backup answer/);
  assert.match(out, /## Slide 2\n### Content\nkept/);
});

test("design notes and review questions sections are removed like speaker notes", () => {
  const out = stripPresenterSections(
    [
      "## Slide 1",
      "### Content",
      "Visible body",
      "### Speaker Notes",
      "SECRET-NOTES",
      "### Design Notes",
      "SECRET-DESIGN",
      "### Review Questions",
      "- SECRET-QUESTION",
      "## Slide 2",
      "### Content",
      "kept",
    ].join("\n"),
  );
  assert.doesNotMatch(out, /SECRET|Design Notes|Review Questions/);
  assert.match(out, /Visible body/);
  assert.match(out, /## Slide 2\n### Content\nkept/);
});

test("adjacent presenter-only sections each disappear without eating the next visible section", () => {
  const out = stripPresenterSections(
    ["## Slide 1", "### Design Notes", "SECRET-DESIGN", "### Visual Direction", "kept", "### Review Questions", "SECRET-QUESTION"].join("\n"),
  );
  assert.doesNotMatch(out, /SECRET/);
  assert.match(out, /### Visual Direction\nkept/);
});
