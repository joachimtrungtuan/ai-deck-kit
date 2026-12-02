/**
 * Removes every presenter-only `###` section — Speaker Notes, Design Notes, Review Questions —
 * from deck content. A section runs until the next `###` heading, the next `## Slide N` heading,
 * or end of file — the same boundary the notes parser uses, so any other heading inside a section
 * is removed with it and presenter-only content never survives into a shareable export.
 * Presenter mode is unaffected: the dev server renders unstripped content.
 */
export function stripPresenterSections(content: string): string {
  return content.replace(/^### (?:Speaker Notes|Design Notes|Review Questions)[^\n]*\n[\s\S]*?(?=^### |^## Slide\s+\d|(?![\s\S]))/gm, "");
}
