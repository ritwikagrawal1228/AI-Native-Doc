# Architecture

## Shape

One Node process serves everything:

- **Next.js 16 (App Router)** renders the pages and the JSON API under `/api`.
- **WebSocket server** at `/collab`, in the same process, for real-time co-editing (Hocuspocus).

There is no separate frontend host and no separate collaboration service.

## Diagrams

### System

```mermaid
flowchart LR
  B["Browser<br/>Next.js pages, Tiptap editor, Yjs"] -->|"HTTPS: pages and /api"| N
  B <-->|"WebSocket /collab: Yjs updates and presence"| W
  subgraph P["One Node process on Render: server.ts"]
    N["Next.js App Router<br/>pages and JSON API"]
    W[Hocuspocus collab server]
    G["access.ts<br/>getDocRole and can"]
    N --> G
    W --> G
  end
  N -->|session| C["Clerk<br/>or local demo sign-in outside production"]
  W -->|session| C
  G --> D[("Turso / libSQL<br/>local.db file locally")]
  N --> D
  W -->|persist document| D
```

### Who can do what

```mermaid
flowchart TD
  R[Request or WebSocket connect] --> S{Signed in?}
  S -- no --> X[401 or redirect to sign-in]
  S -- yes --> O{Owner of the document?}
  O -- yes --> OW["owner: read, comment, edit, share, delete"]
  O -- no --> H["Take the higher of<br/>the person's share role and the link role"]
  H --> N{Any role?}
  N -- no --> NF["404: no access"]
  N -- viewer --> V[read]
  N -- commenter --> CM["read, comment"]
  N -- editor --> E["read, comment, edit"]
```

### Data

```mermaid
erDiagram
  USERS ||--o{ DOCUMENTS : owns
  USERS ||--o{ SHARES : "is granted"
  DOCUMENTS ||--o{ SHARES : "shared through"
  DOCUMENTS ||--o{ VERSIONS : "has history"
  DOCUMENTS ||--o{ COMMENTS : "has threads"
  DOCUMENTS ||--o{ ATTACHMENTS : "has files"
  USERS ||--o{ COMMENTS : writes
  USERS ||--o{ VERSIONS : saves
  USERS ||--o{ ATTACHMENTS : uploads
  DOCUMENTS {
    text id
    text owner_id
    text title
    text content
    text link_access "none, viewer, commenter, editor"
  }
  SHARES {
    text doc_id
    text user_id
    text role "viewer, commenter, editor"
  }
  VERSIONS {
    text id
    text parent_id
    text hash
    text message
  }
```

### User flow: share a document and work on it together

```mermaid
sequenceDiagram
  actor Alice
  actor Bob
  participant App as Docs pages and API
  participant Collab as Collab server
  participant DB as Database
  Alice->>App: Sign in, create "Q3 launch plan"
  App->>DB: Insert document (owner: Alice)
  Alice->>App: Share with Bob as "Can edit"
  App->>DB: Save share (role: editor)
  Bob->>App: Sign in, open it from "Shared with me"
  App->>DB: getDocRole(Bob) returns editor
  Alice->>Collab: Connect and type
  Bob->>Collab: Connect and type
  Collab-->>Alice: Bob's edits and cursor
  Collab-->>Bob: Alice's edits and cursor
  Collab->>DB: Persist the merged document
  Bob->>App: Comment on selected text
  App-->>Alice: Highlight and thread appear
  Alice->>App: Leave the page
  App->>DB: Save a version automatically
  Alice->>App: Later: open History, restore a version
```

## Stack

- **Auth**: Clerk. Hosted sign-in and sign-up, on a development instance. The app stores no passwords.
- **Editor**: Tiptap 3 on top of Yjs. Each document is one Yjs document, named by its document id.
- **Database**: Drizzle ORM with libSQL. Local development uses a SQLite file. Production uses Turso (`libsql://`).
- **UI**: the Astryx design system, with three themes (Light, Dark, Sepia).
- **Validation**: zod on request bodies.

## Auth

- `src/proxy.ts` runs Clerk's middleware. `/`, `/login`, `/signup` and `/api` are public. Other pages redirect signed-out visitors to `/login`. API routes answer 401 JSON themselves.
- `src/lib/auth.ts` `getCurrentUser()` returns the signed-in user for route handlers and server components. On a user's first visit it creates a local `users` row from the Clerk profile. The local table mirrors Clerk users so that sharing can look them up by email.
- The WebSocket server resolves the user from the request cookie (`userFromCookieHeader` in `src/lib/session.ts`, which verifies the Clerk session).

## Data

Tables (`src/lib/db/schema.ts`):

- `users`: id, name, email (unique), color (presence color). Identity comes from Clerk; there is no password column.
- `documents`: id, title, `content` (sanitized HTML), `ydoc` (Yjs state), owner, timestamps.
- `shares`: document, user, role (`editor`, `commenter`, `viewer`). The owner is `documents.owner_id`, not a share row.
- `versions`: id, document, parent, hash, title, content, message, author, created time.
- `comments`: id, document, parent (for replies), author, body, quote, resolved flag, created time.

`documents.content` is kept current from the live editor within about 2 seconds of an edit, so REST readers (export, version history, dashboard) see fresh HTML. `documents.ydoc` holds the collaboration state. It is seeded from `content` the first time a document is opened in the editor.

## Permissions

All access decisions go through one permission matrix in `src/lib/access.ts`:

- `getDocRole(docId, userId)` resolves the caller's role (owner, editor, commenter, viewer, or none).
- `can(role, action)` decides whether that role may perform an action.

API routes check through these two functions. The WebSocket server applies the same roles: owner and editor get read-write, commenter and viewer get read-only, and a user with no role is rejected.

Response codes: not signed in is 401, no access to the document is 404 (so its existence is not revealed), and a role too low for the action is 403.

## Version history

Versions are immutable snapshots, addressed by a hash of their content, and each one points to its parent. A new snapshot whose hash equals the head is not stored again. The history view shows a diff against an earlier version and can restore it.

Why not real git: the host has no durable disk, so a git repository on the server would not survive a restart or redeploy. Storing snapshots as rows in the same database keeps history on the same durable store as the documents, and the parent pointers give a linear history.

Restoring a version applies its content in the restoring client, which syncs it to everyone editing, then saves a new version with the message `Restored from <date>`. Nothing is deleted.

## What was prioritised and why

- Real-time co-editing and presence first, because they are the core of the app and the hardest part to retrofit.
- Real auth (Clerk) instead of a pick-a-user login, so sharing and presence work between real, separate accounts.
- Role-based sharing enforced in one place, so the editor, the REST API and the WebSocket server cannot disagree about who can do what.
- Version history as hash-addressed snapshots, so restore is safe and never destructive.
- Import and export limited to the formats the brief asked for, with a 2 MB limit on imports.

## Deliberately left out

- Suggestion mode (tracked changes you can accept or reject).
- Offline editing.
- Email invitations. Sharing needs an existing account.
- Comment highlights inside the text. Comments store the quoted text, not an anchored span.

## What I would add with 2 to 4 more hours

- Comment anchors that highlight the commented text in the editor.
- Email invitations with a link that grants a role.
- A mobile layout pass (the 390px view is rough today).
- Export to `.docx`, to match the import formats.

## Added after the first build

- **Link access**: `documents.link_access` (none, viewer, commenter, editor). `getDocRole()` in `src/lib/access.ts` returns the higher of a person's share role and the link role, so the same single gate covers routes and the WebSocket server. A link role never grants share or delete. Link visitors must be signed in.
- **Attachments**: an `attachments` table holds the file bytes (2 MB cap) with the document id. List and download need read access, upload and delete need edit access, and an attachment is always looked up by its id together with the document id.
- **Import into an open document**: `POST /api/docs/:id/import` parses the file with the same importer as new-document import and returns HTML; the client inserts it through the live editor, so it syncs through Yjs like typing.
- **Comment highlights**: ProseMirror decorations computed from each open thread's quoted text. Nothing is written into the document. A highlight is lost if the quoted text itself is edited.
- **Automatic versions**: the document page saves a version when an editor leaves it (tab hidden, page closed, navigation). The server skips the save when nothing changed since the last version.
- **Local demo sign-in**: when `CLERK_SECRET_KEY` is empty and `NODE_ENV` is not `production`, `/login` offers three demo people and sets an httpOnly cookie that `getCurrentUser()` and the WebSocket auth both read. In production without Clerk keys the app fails to start serving pages; it never falls back to demo sign-in.
- **Page setup, print and PDF**: page size and orientation are kept per browser in localStorage and drive both the on-screen paper and the `@page` print rule. PDF export uses the browser print dialog.
