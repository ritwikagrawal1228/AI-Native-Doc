# Architecture

## Shape

One Node process serves everything:

- **Next.js 16 (App Router)** renders the pages and the JSON API under `/api`.
- **Hocuspocus** runs the WebSocket server at `/collab`, on the same process, for real-time co-editing.

There is no separate frontend host and no separate collaboration service.

## Stack

- **Editor**: Tiptap 3 on top of Yjs. Each document is one Yjs document, named by its document id.
- **Database**: Drizzle ORM with libSQL. Local development uses a SQLite file. Production uses Turso (`libsql://`).
- **UI**: the Astryx design system.
- **Validation**: zod on every request body.

## Data

Tables (`src/lib/db/schema.ts`):

- `users`: id, name, email (unique), password hash, color (presence colour).
- `sessions`: token, user, expiry. Cookie `session` is httpOnly, sameSite lax, secure in production.
- `documents`: id, title, `content` (sanitized HTML), `ydoc` (Yjs state), owner, timestamps.
- `shares`: document, user, role (`editor`, `commenter`, `viewer`). The owner is not a row here; it is `documents.owner_id`.
- `versions`: id, document, parent, hash, title, content, message, author, created time.
- `comments`: id, document, parent (for replies), author, body, quote, resolved flag, created time.

`documents.content` is kept current from the live editor within about 2 seconds of an edit, so REST readers (export, version history, dashboard) always see fresh HTML. `documents.ydoc` holds the collaboration state. It is seeded from `content` the first time a document is opened in the editor.

## Permissions

All access decisions go through one permission matrix in `src/lib/access.ts`:

- `getDocRole(docId, userId)` resolves the caller's role (owner, editor, commenter, viewer, or none).
- `can(role, action)` decides whether that role may perform an action (read, comment, edit, share, delete).

Every API route checks through these two functions. The WebSocket server authenticates from the session cookie on the upgrade request and applies the same roles: owner and editor get read-write, commenter and viewer get read-only, and a user with no role is rejected.

Response codes follow one rule: not signed in is 401, no access to the document is 404 (so the document's existence is not revealed), and a role too low for the action is 403.

## Version history

Versions are immutable snapshots, addressed by a hash of their content, and each one points to its parent. A new snapshot whose hash equals the head is not stored again.

Why not real git: the host has no durable disk, so a git repository on the server would not survive a restart or redeploy. Storing snapshots as rows in the same database keeps history on the same durable store as the documents, and the parent pointers give the same linear history that git would.

Restoring a version calls `editor.commands.setContent(version.content)`, which syncs to everyone editing, then saves a new version with the message `Restored from <date>`. Nothing is deleted.

## What was prioritised and why

- Real-time co-editing and presence first, because they are the core of the app and the hardest part to retrofit.
- Role-based sharing enforced in one place, so the editor, the REST API and the WebSocket server cannot disagree about who can do what.
- Version history as hash-addressed snapshots, so restore is safe and never destructive.
- Import and export limited to the formats the brief asked for, with a 2 MB limit on imports.

## Deliberately left out

- Suggestion mode (tracked changes you can accept or reject).
- Offline editing.
- Email invitations. Sharing needs an existing account.
- Comment highlights inside the text. Comments are attached to a document with a quote, not anchored to a span.

## What I would add with 2 to 4 more hours

- Comment anchors that highlight the commented text in the editor.
- Email invitations with a link that creates an account and grants the role.
- Export to `.docx`, to match the import formats.
- A test of the WebSocket role rules end to end, alongside the existing unit tests.
