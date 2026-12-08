# AI Workflow

## Tools

- **Claude Code** as the lead agent. It wrote the shared build contract, assigned lanes, and reviewed and integrated the results.
- **Worker agents** in separate tmux panes, each in its own git worktree and branch, on Claude Opus and GPT models.
- **Task contracts**: each lane had a written contract with its goal, the files it owns, and the checks it must pass (`tsc --noEmit`, `npm test`).
- **Browser testing agent**: drove the deployed app in Chrome through an 11-step test (see `qa/REPORT.md`).
- **Context7** for current library documentation, since several APIs (Next.js 16, Tiptap 3, Clerk) differ from older versions.

## Where AI sped things up

- **Parallel lanes against one contract.** Auth, the document API, the real-time server, the editor UI and the import/export work ran at the same time, because the contract fixed the shared types, routes and component props up front.
- **Tests alongside the code.** Each lane wrote tests for its own module and had to pass them before reporting done. The suite has 123 tests.
- **Docs.** The README, architecture notes and this file were drafted from the contract and the code.

## What was changed or rejected

- The first plan (seeded users with a pick-a-user login, no real time) was rejected by the candidate in favour of real auth, real-time editing, comments and history.
- Custom password auth written by one agent was discarded for Clerk before it was merged.
- A worker's proposal to patch one page's colours was rejected in favour of fixing the root cause: the CSS cascade layer order, globally.
- A test that depended on a fixed one-second wait was rewritten to wait for the real condition.

## How correctness was verified

- Every lane ran typecheck and tests before hand-in.
- The lead re-ran typecheck, the full test suite and a production build on main after every merge.
- A separate browser-testing agent ran an 11-step scenario with two signed-in users against the deployed site. Its report first caught that the deployed app rendered almost unstyled, which unit tests could not see. The report and screenshots are in `qa/`.

## Decisions I made by hand (STAR)

The agents wrote the code. These are the calls I made myself, each as Situation, Task, Action, Result.

**1. Threw out the first plan**
- Situation: the first AI plan was a toy: pick a user from a list, no live editing.
- Task: make it a real collaborative editor.
- Action: I rejected the plan and asked for real sign-in, live co-editing, comments and version history.
- Result: the build was re-planned around Yjs real-time editing before any code was merged.

**2. Bought auth instead of building it**
- Situation: one agent had written its own password login.
- Task: keep the risky part safe.
- Action: I had that code discarded and switched to Clerk.
- Result: no home-made password handling shipped; sign-in works on the live site.

**3. Picked the hosting**
- Situation: the AI proposed Vercel and Postgres, which does not fit a long-lived WebSocket server.
- Task: choose somewhere the live editing can actually run.
- Action: I chose Render for the server and Turso for the database, and supplied the accounts.
- Result: one service serves pages and live editing at https://ai-native-doc.onrender.com.

**4. Made the app match the mockup**
- Situation: I approved a mockup first, but the built screens drifted from it.
- Task: get what I approved.
- Action: I had a browser agent compare every screen with the mockup and sent the differences back as fixes.
- Result: dashboard, sign-in, panels and the document header were reworked to match.

**5. Sharing had to work like Google Docs**
- Situation: the share box only listed people; the role choice was hidden and there was no link sharing.
- Task: make access levels obvious.
- Action: I asked for a visible View / Comment / Edit picker and "anyone with the link" access.
- Result: both shipped behind the single permission check, with tests that a link can never grant sharing or deleting.

**6. Comments had to be visible in the text**
- Situation: comments lived only in the side panel, and clicking highlighted text to open them felt wrong.
- Task: make it clear what a comment is about without hijacking clicks.
- Action: I asked for inline highlights, then changed the trigger to a small comment icon on hover.
- Result: commented text is highlighted for everyone and the thread opens from the icon.

**7. Filled the gaps against the brief**
- Situation: reading the brief again, attachments, importing into an existing document and PDF export were missing.
- Task: close every listed requirement.
- Action: I named each missing item and had them built in parallel.
- Result: attachments, import at the cursor, PDF export, page setup and print are in the document header.

**8. Nobody should lose work**
- Situation: versions were only saved when someone pressed a button.
- Task: keep a restore point without asking people to remember.
- Action: I asked for a version to be saved automatically when an editor leaves the page.
- Result: leaving a document creates a version, and unchanged documents are skipped.

**9. True black, not dark blue**
- Situation: the dark theme was a bluish navy.
- Task: get the theme I asked for.
- Action: I rejected it and specified pure #000000.
- Result: Dark is neutral black, alongside Light and Sepia.

**10. A reviewer must be able to run it with zero setup**
- Situation: running locally needed Clerk keys, so a fresh clone showed an error page.
- Task: one command, no accounts.
- Action: I required a local mode with no Clerk setup, and that it can never switch on in production.
- Result: `npm run local` gives "Continue as Alice / Bob / Carol"; a test proves it stays off in production.

**11. Show it, do not just describe it**
- Situation: the landing page was static and there was no walkthrough.
- Task: let a reviewer see the product working in under two minutes.
- Action: I asked for animated feature demos, a moving dot background, and a motion-graphics walkthrough made with HyperFrames instead of a screen recording.
- Result: the landing page shows the features moving and the video plays at /walkthrough.mp4.

**12. Chose speed over ceremony near the deadline**
- Situation: the AI lead kept waiting on browser checks and its own context was being reset mid-task.
- Task: keep shipping in the last half hour.
- Action: I turned off the automatic lead reset, told it to deploy and let me test the live site myself, and had work split across parallel agents.
- Result: features went live in minutes each; what I did not get checked in a browser is listed under Known limits in the README.

**13. Set which model does what**
- Situation: every agent could have run on the most expensive model.
- Task: spend the strongest models only where they matter.
- Action: I set the routing: one lead model coordinating, Opus for hard code, auth and reviews, GPT models for implementation lanes and browser testing, Haiku for docs and lookups.
- Result: around a dozen agents worked in separate git worktrees at once, each with a written task contract.
