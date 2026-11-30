# Working agreement
- Build what BRIEF.md asks; never cut scope quietly.
- One responsibility per module (under ~300 lines); tests with every change; no secrets in git.
- Touch only the files your task owns. Conventional Commits.
- Tests must really run: never `--pass-with-no-tests`; Playwright specs live in `e2e/`.
- UI follows docs/playbooks: one primary action per screen, designed empty/error states, plain copy.
