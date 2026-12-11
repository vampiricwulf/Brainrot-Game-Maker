---
description: Run the checks (npm run gate) in the background and report what failed
---

Run the whole gate and report what failed. $ARGUMENTS

1. In a worktree, if `node_modules` is missing, link the main checkout's:
   `ln -s <main checkout>/node_modules node_modules` and the same for `buzzer/node_modules` and
   `tools/shared-lists/node_modules`.
2. Start `npm run gate` **in the background** (it takes over 10 minutes: the version check, the format check,
   svelte-check, the e2e type check, the unit tests, the buzzer check, the shard check, Shared Lists' packages, type check, unit
   tests and page build, the build, then every e2e file 3 at a time with quiet output).
   Send its output to a file, e.g. `npm run gate > gate.log 2>&1`. Don't start it twice, and don't run the e2e suite
   in the foreground.
3. While it runs, do nothing that rebuilds `dist/` or edits `src/`: the e2e files would test a different build.
4. When it ends, read the summary at the end of the log, not the whole log. It says which step or which e2e files
   failed. For each failed e2e file, read only its part of the log (search for the file's name, `FAIL` and
   `Assertion failed`) and the pictures whose paths its log prints (`failure screenshot: …`). Older files in
   `test-results/` may be left over from earlier runs (the runner clears a file's own before it runs it).
5. Report: passed, or each failure with the step or file, the failing check's message, and the likely cause in one
   line. Say which failures look like flakes (a timeout that passes when you run `node tests/e2e/<name>.mjs` once on
   its own) and which are real. Don't fix anything unless asked.
