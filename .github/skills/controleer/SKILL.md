---
name: controleer
description: Review the OrbitControl application against its specification, run its tests, and report prioritized findings without changing files.
---

# Review OrbitControl

Perform a read-only review of the current application. Do not edit, format, generate, or delete project files unless the user explicitly asks for changes.

1. Read `AGENTS.md` and `docs/specificatie.md` first. Use the specification as the source of truth for required behavior and edge cases.
2. Read `README.md`, `index.html`, `style.css`, `simulation.js`, `storage.js`, `ui.js`, and the tests under `tests/`. Compare implemented behavior with the specification, including the builder, calculations, mission readiness, storage, orbital dashboard, and Defense Center.
3. Run **all** unit tests with Node's test runner (`node --test`). Record the command, result, and any failures. If tests cannot run, say why; never claim they passed without running them.
4. Look for reproducible bugs, missing validation, security issues, and unnecessary code duplication. Pay particular attention to untrusted satellite names and saved data, logo validation, grid and rotation boundaries, storage failures, and separation of simulation rules from DOM and storage code.
5. Check whether `README.md` describes current features accurately and distinguishes them from planned work. Note missing or misleading claims.

Report findings in priority order. For each finding, give a priority (high, medium, or low), file name and line when possible, the observed behavior or evidence, and the expected behavior from the specification. Separate confirmed defects from unverified risks or test-coverage gaps. Include the actual test result and state clearly if no findings were found. Keep the report understandable to a beginner.

Do not silently fix findings or change files during the review. Do not claim a browser or security check was performed unless it was actually performed.
