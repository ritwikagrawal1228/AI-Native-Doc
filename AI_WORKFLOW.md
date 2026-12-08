# AI Workflow

## Tools

- **Claude Code** as the lead agent. It wrote the shared build contract, assigned lanes, and reviewed and integrated the results.
- **Worker agents** in separate tmux panes, each in its own git worktree and branch, on Claude Opus and GPT models.
- **Task contracts**: each lane had a written contract with its goal, the files it owns, and the checks it must pass (`tsc --noEmit`, `npm test`).
- **Browser testing agent**: drove the deployed app in Chrome through an 11-step test (see `qa/REPORT.md`).
- **Context7** for current library documentation, since several APIs (Next.js 16, Tiptap 3, Clerk) differ from older versions.

## Where AI sped things up

- **Parallel lanes against one contract.** Auth, the document API, the real-time server, the editor UI and the import/export work ran at the same time, because the contract fixed the shared types, routes and component props up front.
- **Tests alongside the code.** Each lane wrote tests for its own module and had to pass them before reporting done. The suite has 101 tests.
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
