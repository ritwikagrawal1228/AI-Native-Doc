# AI-Native-Doc

A Google-Docs-style editor where several signed-in people write the same document in real time.

- Live: https://ai-native-doc.onrender.com (free Render tier: the first load after a quiet period can take up to a minute)
- Video walkthrough: https://ai-native-doc.onrender.com/walkthrough.mp4

## Screenshots

Taken on the live build with the demo accounts.

| Landing | Sign-in |
|---|---|
| ![Landing page for signed-out visitors](docs/screenshots/01-landing.png) | ![Sign-in page with the demo accounts](docs/screenshots/02-sign-in.png) |
| **Dashboard: owned and shared** | **Editor** |
| ![Dashboard with Owned by me and Shared with me](docs/screenshots/03-dashboard.png) | ![Document editor with headings, a list and formatted text](docs/screenshots/04-editor.png) |
| **Share: roles and General access** | **Comments with inline highlight** |
| ![Share dialog with the role picker and General access](docs/screenshots/06-share-dialog.png) | ![Comments panel with a thread and the highlighted text](docs/screenshots/07-comments.png) |
| **Version history** | **Attachments** |
| ![History panel with saved versions](docs/screenshots/08-history.png) | ![Attachments dialog with one file](docs/screenshots/09-attachments.png) |
| **Page setup** | **Dark (true black)** |
| ![Page setup popover with landscape applied](docs/screenshots/10-page-setup.png) | ![Editor in the Dark theme](docs/screenshots/11-dark.png) |
| **Sepia** | |
| ![Editor in the Sepia theme](docs/screenshots/12-sepia.png) | |

## Features

- **Auth**: Clerk sign-in and sign-up, with seeded demo accounts. Signed-out visits to a document redirect to sign-in.
- **Documents**: every document has an owner. The dashboard separates "Owned by me" from "Shared with me".
- **Rich text**: bold, italic, underline, headings, bullet and numbered lists, undo and redo.
- **Real-time co-editing**: live cursors with names, and presence avatars of who is in the document.
- **Sharing**:
  - Share with a named person as Viewer, Commenter or Editor.
  - General access: anyone with the link can view, comment or edit. Copy link.
- **Comments**: comment on selected text, reply, resolve. Open threads are highlighted inline in the document.
- **Version history**: save versions, view a diff, restore. A restore is saved as a new version. A version is also saved automatically when an editor leaves the document.
- **Import and export**:
  - Import `.txt`, `.md` or `.docx` (max 2 MB) as a new document.
  - Import a `.txt`, `.md` or `.docx` file into an existing document at the cursor.
  - Export to Markdown, or to PDF through the print dialog (Save as PDF).
- **Attachments**: upload files (max 2 MB) to a document, list, download and remove them.
- **Page setup and Print**: A4, Letter or Legal, portrait or landscape.
- **Themes**: Light, Dark and Sepia.

## Architecture note: what was prioritized and why

Stack: Next.js 16 with a custom `server.ts`, Tiptap 3 on Yjs over Hocuspocus, Clerk, Drizzle on libSQL (Turso in production), Astryx UI, one Docker service on Render.

1. **Correct real-time co-editing.** Each document is a Yjs CRDT synced over a WebSocket server (`/collab`) in the same Node process as Next.js. Conflict-free collaboration is the core of the product and the hardest part to retrofit.
2. **One permission gate.** `getDocRole()` and `can()` in `src/lib/access.ts` are used by every API route and by the WebSocket server (owner and editor read-write, commenter and viewer read-only). Sharing must be enforced in one place so no path disagrees.
3. **Clerk for auth** instead of hand-written password code. Auth is security-critical and not the differentiator; the app stores no passwords.
4. **libSQL with a local file fallback.** Without `DATABASE_URL` it uses `file:./local.db`, so it runs locally with no database setup; production points the same code at Turso.
5. **Tests next to each module** (`*.test.ts` beside the code they cover).

Deliberately cut or simplified to fit the time box: the items under Known limits. Details in [ARCHITECTURE.md](ARCHITECTURE.md).

## Demo accounts

| Name | Email | Password |
|---|---|---|
| alice | alice+clerk_test@example.com | DocsDemo2026! |
| bob | bob+clerk_test@example.com | DocsDemo2026! |
| carol | carol+clerk_test@example.com | DocsDemo2026! |

If Clerk asks for an email code for these test addresses, the code is `424242`.

### Try sharing in two windows

1. Normal window: sign in as alice, create a document, open Share.
2. Share it with `bob+clerk_test@example.com` as Editor.
3. Private (incognito) window: sign in as bob. The document is under "Shared with me"; open it.
4. Type in either window. Both update live, with the other person's cursor and avatar. Change bob to Viewer and his editor becomes read-only.

## Run locally (one command)

Prerequisites: Node 22 (the Dockerfile uses `node:22-slim`) and npm. Clerk keys are optional locally and required in production.

```bash
npm run local
```

This runs `scripts/local.mjs`, which:

1. runs `npm install` if `node_modules` is missing,
2. copies `.env.example` to `.env.local` if `.env.local` is missing,
3. starts the dev server (`npm run dev`, which runs `server.ts`: Next.js plus the WebSocket server).

It serves http://localhost:3000 (set `PORT` to change it).

Without Clerk keys (a fresh clone, no env edits) the app uses a local demo sign-in: `/login` shows "Continue as Alice / Bob / Carol", and those three people are created in the local database on first use. Use a normal and a private window to be two people at once. Demo sign-in only turns on when `CLERK_SECRET_KEY` is empty and `NODE_ENV` is not `production`; a production run without Clerk keys fails instead of falling back to it.

To use real Clerk sign-in locally, stop the server, then fill in two values in `.env.local` from your Clerk dashboard (https://dashboard.clerk.com, your application, API keys):

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`

Run `npm run local` again. To create the demo accounts in your own Clerk application (safe to run again):

```bash
npx tsx scripts/seed-clerk.ts
```

Database: `.env.example` sets `DATABASE_URL=file:./local.db`. If `DATABASE_URL` is unset the code falls back to the same `file:./local.db`. Tables are created on startup, so no database setup is needed.

## Deploy to the cloud (one click)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/ritwikagrawal1228/AI-Native-Doc)

The button reads `render.yaml`: one free Docker web service built from the `Dockerfile`, health check `/login`. Render asks for:

- `DATABASE_URL`: a Turso URL (`libsql://...`). The service has no durable disk, so use Turso rather than a file.
- `DATABASE_AUTH_TOKEN`: the Turso token.

`render.yaml` does not list the Clerk keys. Add `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/login` and `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/signup` in the service's Environment settings. The publishable key is read by `next build` inside the Docker build, so set it before the first build.

After the first setup every deploy is:

```bash
git push origin main
```

Auto-deploy is on, so Render rebuilds on each push to `main`.

Alternative with Docker on any host:

```bash
docker build -t ai-native-doc .
docker run -p 3000:3000 --env-file .env.local ai-native-doc
```

## Tests and checks

```bash
npm test             # vitest
npx tsc --noEmit     # type check
npm run build        # production build
```

Current result: 128 tests pass.

### One meaningful test, explained

`src/components/editor/CollabEditor.test.ts` starts a real Hocuspocus WebSocket server and renders two real `CollabEditor` clients: Alice as owner and Bob as viewer. It asserts that Bob sees "Read-only document" with no toolbar and cannot edit, that Alice sees Bob's presence avatar, that Alice's bold text reaches Bob with her named caret, and that undo and redo sync. It then flips the server to read-only and drops the sockets; Alice reconnects as read-only. It matters because it runs the actual sync and permission path, not a mock.

```bash
npx vitest run src/components/editor/CollabEditor.test.ts
```

Second most important: `src/lib/docs.test.ts` checks every role (owner, editor, commenter, viewer, stranger) against each document action, plus link access.

## Project structure

```
server.ts              Next.js + WebSocket collab server in one process
src/app/               pages and /api route handlers
src/components/        editor, sharing, comments, history UI
src/lib/               access control, docs, auth, db (Drizzle schema)
src/server/            collab (Hocuspocus) server
scripts/               seed-clerk.ts, local.mjs
qa/                    browser QA report and screenshots
Dockerfile, render.yaml
```

More: [ARCHITECTURE.md](ARCHITECTURE.md), [AI_WORKFLOW.md](AI_WORKFLOW.md), [SUBMISSION.md](SUBMISSION.md).

## Known limits

- Link visitors must be signed in.
- Documents opened only through a link do not appear under "Shared with me".
- A comment highlight follows the quoted text and is lost if that text is edited.
- Page setup is remembered per browser, not per document.
- Attachments are stored in the database, with a 2 MB cap.
- Clerk runs on a development instance (shows a development badge).
- Free hosting sleeps when idle.
- No offline editing, suggestion mode or email invitations.
- Mobile layout is rough at 390px width.
