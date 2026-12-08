# Build contract (all lanes)

Collaborative document editor. One Node process: Next.js 16 (App Router) plus a Hocuspocus WebSocket server.
Read `AGENTS.md` first: Next.js 16 differs from older versions, and all UI uses the Astryx design system (`npx astryx ...`).

## Foundation already on main (import, do not rewrite)
- `src/lib/types.ts`: every shared type and constant.
- `src/lib/db`: `const db = await getDb()`, `schema` (users, sessions, documents, shares, versions, comments). Tests: `await getDb("file::memory:")` or a temp file URL. Demo users alice, bob, carol `@example.com`, password `demo1234`, seeded on start.
- `src/lib/auth.ts`: `getCurrentUser()` for route handlers and server components.
- `src/lib/session.ts`: `createSession`, `deleteSession`, `userFromToken`, `userFromCookieHeader` (no Next imports, safe for the WS server).
- `src/lib/password.ts`: `hashPassword`, `verifyPassword`.
- `src/lib/access.ts`: `can(role, action)`, `getDocRole(docId, userId)`. Every route checks through these.
- `src/lib/sanitize.ts`: `sanitizeHtml(html)`. Apply on every content write.
- `src/lib/client.ts`: browser `api<T>(path, { method, json })`, throws `ApiRequestError`.

## HTTP API (JSON; errors are `{ error }` with 400, 401, 403, 404, 413)
Not signed in: 401. No access to the document: 404 (do not reveal it exists). Role too low: 403. Validate bodies with zod. IDs: `crypto.randomUUID()`.

| Route | Who | Result |
|---|---|---|
| POST `/api/auth/signup` `{name,email,password}` | anyone | 201 `{user}`, sets cookie |
| POST `/api/auth/login` `{email,password}` | anyone | `{user}`, sets cookie |
| POST `/api/auth/logout` | user | 204 |
| GET `/api/auth/me` | user | `{user}` |
| GET `/api/users?q=` | user | `{users: User[]}` matching name or email, without self |
| GET `/api/docs` | user | `{owned: DocSummary[], shared: DocSummary[]}` |
| POST `/api/docs` `{title?,content?}` | user | 201 `{doc: Doc}` |
| GET `/api/docs/:id` | read | `{doc: Doc}` |
| PATCH `/api/docs/:id` `{title?,content?}` | edit | `{doc: Doc}` |
| DELETE `/api/docs/:id` | delete | 204 |
| GET `/api/docs/:id/shares` | read | `{shares: Share[]}` |
| PUT `/api/docs/:id/shares` `{email,role}` | share | `{share: Share}` (upsert; 404 unknown email; 400 sharing with self) |
| DELETE `/api/docs/:id/shares/:userId` | share | 204 |
| GET `/api/docs/:id/versions` | read | `{versions: VersionSummary[]}` newest first |
| POST `/api/docs/:id/versions` `{message?}` | edit | 201 `{version: Version}` snapshot of current title+content; if the hash equals the head, 200 with the head |
| GET `/api/docs/:id/versions/:vid` | read | `{version: Version}` |
| GET `/api/docs/:id/comments` | read | `{threads: CommentThread[]}` |
| POST `/api/docs/:id/comments` `{body,quote?,parentId?}` | comment | 201 `{comment: Comment}` |
| PATCH `/api/docs/:id/comments/:cid` `{resolved}` | comment | `{comment: Comment}` |
| DELETE `/api/docs/:id/comments/:cid` | author or owner | 204 |
| POST `/api/import` multipart `file` (.txt .md .docx, max 2 MB) | user | 201 `{doc: Doc}` |
| GET `/api/docs/:id/export?format=md\|html` | read | file download |

Cookie: `session`, httpOnly, sameSite lax, secure in production, 7 days.

## Real time
- WebSocket at `COLLAB_PATH` (`/collab`), Yjs document name = document id, Tiptap default fragment.
- The server authenticates from the session cookie on the upgrade request. owner and editor read-write; commenter and viewer read-only; no role: reject.
- The server persists Yjs state in `documents.ydoc`, seeds a first-time Yjs document from `documents.content`, and keeps `documents.content` (sanitized HTML) and `updatedAt` current within about 2 seconds of an edit. So REST readers (export, versions, dashboard) always see fresh HTML.
- Restore a version: the client calls `editor.commands.setContent(version.content)` (which syncs to everyone), then POSTs a new version with message `Restored from <date>`.
- Presence: Yjs awareness, user `{ name, color }`.

## UI component contract
| Component | File | Props |
|---|---|---|
| `AppHeader` | `src/components/AppHeader.tsx` | `{ user: User; children?: ReactNode }` |
| `CollabEditor` | `src/components/editor/CollabEditor.tsx` | `{ docId: string; user: User; role: Role; onReady?: (editor: Editor) => void; onStatus?: (s: "connecting" \| "saved" \| "saving" \| "offline") => void }` renders toolbar, presence avatars and the editor |
| `ShareDialog` | `src/components/panels/ShareDialog.tsx` | `{ docId: string; role: Role; isOpen: boolean; onClose: () => void }` |
| `CommentsPanel` | `src/components/panels/CommentsPanel.tsx` | `{ docId: string; role: Role; user: User; editor: Editor \| null }` |
| `HistoryPanel` | `src/components/panels/HistoryPanel.tsx` | `{ docId: string; role: Role; editor: Editor \| null }` |

Pages: `/login`, `/signup`, `/` (dashboard), `/docs/[id]`. Signed-out visitors are redirected to `/login`.

## Rules for every lane
- Touch only the files your task names. `package.json` is frozen: every dependency is installed already. If one is truly missing, message the lead.
- No stubs, no TODOs, no fake data. Errors are shown to the user, not swallowed.
- Commit to your branch with explicit `git add <paths>`, plain messages, no AI attribution, no em dashes anywhere.
- Before `teamctl done`: `npx tsc --noEmit` and `npm test` pass. If a file you import from another lane is not on main yet, run `git merge main` first; if it is still missing, code to this contract and say so in your report.
- Dev server, if you need one: `PORT=<your port> npm run dev` and stop it when done.
