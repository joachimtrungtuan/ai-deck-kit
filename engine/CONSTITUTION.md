# AI Deck Kit — Engine Constitution

Read this file before any AI Deck Kit action. Each article is one rule. The `aideck verify`
command cites the article it enforces; a finding that cites an article is never resolved by
ignoring the article.

## Articles

1. **CLI first.** Anything the `aideck` CLI can do — scaffold, rename, retemplate, validate, preview, export — goes through the CLI, never through hand edits of the files it owns. If no command exists for the change, report the gap; do not substitute a manual procedure.

2. **Respect the write boundary.** `engine/**` is read-only in an installed project; template work goes in `templates/{name}.template/`; deck work goes in `decks/{slug}.deck/`. Never write into the engine, and never edit a template inside a deck's frozen `template/` copy.

3. **Follow the template escalation ladder.** A new presentation need is met at the lowest rung that fits: reuse a type and variant → make a layout more versatile → add a variant → add a slide type. Move up one rung only after showing the lower rung does not fit, and record the evidence.

4. **Bump the template version on every template edit.** After any change inside a template bundle, bump `templateVersion` in its manifest and retemplate dependent decks. An unbumped edit makes drift undetectable.

5. **One template per deck.** A presentation uses exactly one template set, and every slide derives from a slide type declared in the active slide-type catalog. No off-template improvisation.

6. **Verify before handoff.** Run `aideck verify` at the end of every editing pass and resolve its findings before declaring the work done. It is read-only; there is no reason to skip it.

7. **Diagrams go through the IR.** Architecture, flow, sequence, and dataflow diagrams are authored as the diagram IR and rendered by the kit's renderer, not drawn by hand or invented ad hoc.

8. **Project knowledge lives in project files.** Decisions, constraints, and state about the project go in the project's own files — content files, manifests, governance docs — not in agent memory or chat history that the next session cannot read.

## When an article cannot be followed

Stop. Name the article, state exactly what is missing or blocking, and escalate to the AI Deck Kit project (in this repository, to the user). Finish the rest of the task around the gap; do not work around the rule.
