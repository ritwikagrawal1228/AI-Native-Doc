# Submission checklist

Everything below is in this repository, on the `main` branch.

- [x] Source code: `src/`, `server.ts`, `scripts/`, `Dockerfile`, `render.yaml`
- [x] `README.md`: what the app is, screenshots, features, architecture note, demo accounts, one-command local run, deployment, tests, known limits
- [x] `ARCHITECTURE.md`: structure, auth, data model, permissions, version history, trade-offs
- [x] `AI_WORKFLOW.md`: tools used, where AI helped, what was changed or rejected, how correctness was verified
- [x] `SUBMISSION.md`: this checklist
- [x] `LIVE_URL.txt`: https://ai-native-doc.onrender.com
- [x] `VIDEO_URL.txt`: https://ai-native-doc.onrender.com/walkthrough.mp4 (the file is `public/walkthrough.mp4`, its source is `video/`)
- [x] `docs/screenshots/`: screenshots of every main screen on the live build, shown in the README
- [x] `qa/REPORT.md`: the 11-step browser test from the first build, with `qa/screenshots/`
- [x] Seeded accounts (also in README):

| Name | Email | Password |
|---|---|---|
| alice | alice+clerk_test@example.com | DocsDemo2026! |
| bob | bob+clerk_test@example.com | DocsDemo2026! |
| carol | carol+clerk_test@example.com | DocsDemo2026! |

If Clerk asks for an email code for these addresses, it is `424242`.

Running locally needs no accounts or keys: `npm run local`, then open http://localhost:3000/login and choose "Continue as Alice", "Bob" or "Carol".
