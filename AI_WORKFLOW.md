# AI Workflow

## Tools

- **Claude Code** as the lead agent. It wrote the shared build contract, assigned lanes, and reviewed and integrated the results.
- **Worker agents** in separate tmux panes, each in its own git worktree and branch, on Claude Opus and GPT models.
- **Task contracts**: each lane had a written contract with its goal, the files it owns, and the checks it must pass (`tsc --noEmit`, `npm test`).
- **Browser testing agent**: drove the running app in Chrome.
- **Context7** for current library documentation, since several APIs (Next.js 16, Tiptap 3) differ from older versions.

## Where AI sped things up

- **Parallel lanes against one contract.** Auth, the document API, the real-time server, the editor UI and the import/export work ran at the same time, because the contract fixed the shared types, routes and component props up front.
- **Tests alongside the code.** Each lane wrote tests for its own module and had to pass them before reporting done.
- **Docs.** The README, architecture notes and this file were drafted by a worker from the contract and the code, then checked by the lead.

## What was changed or rejected

[FILL: lead]

## How correctness was verified

[FILL: lead]
