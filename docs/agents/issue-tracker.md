# Issue tracker: GitHub

Specs and tickets live in GitHub Issues: huyhoangg/shiftplan.
Use the gh CLI with --repo huyhoangg/shiftplan explicitly.

## Conventions

- Publish a spec as a GitHub issue.
- Publish each implementation ticket as a separate issue.
- Link tickets to their spec using --parent.
- Record blockers using native dependencies: --blocked-by.
- A ticket is startable when every blocker is closed.
- Use --body-file for multiline descriptions and comments.
- Read the full issue body and comments before working.
- Apply status labels from triage-labels.md.
- Explain completion in a comment before closing an issue.
- Keep parent specs open unless explicitly instructed to close them.

## Pull requests as a triage surface

PRs as a request surface: no.
