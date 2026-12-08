# Collaborative Document Editor

A web app for writing documents together in real time. Sign up, create a document, share it with other users by role, and edit it at the same time as them. You can see who else is in the document, comment on passages, keep version history, and restore earlier versions.

- Live URL: https://ai-native-doc.onrender.com (free hosting: the first load after a quiet period can take up to a minute)
- Video walkthrough: [FILL: video URL]

## Features

- **Auth**: hosted sign-in and sign-up through Clerk. Signed-out visitors see a public landing page; visiting a document while signed out redirects to sign-in.
- **Documents**: create, rename, edit and persist documents. See the documents you own and the ones shared with you on the dashboard.
- **Rich text**: bold, italic, underline, headings and lists, with a toolbar.
- **Real-time co-editing**: several people edit the same document at once. Changes sync live over a WebSocket.
- **Presence**: avatars show who is in the document now.
- **Comments**: comment on a selected passage, reply, and resolve. Comments are stored with the quoted text.
- **Version history**: save versions, view the diff against an earlier version, and restore one. A restore is saved as a new version.
- **Sharing with roles**:
  - **Owner**: full control, including sharing.
  - **Editor**: reads and edits the document, comments.
  - **Commenter**: reads and comments, cannot edit.
  - **Viewer**: reads only.
- **Import**: `.txt`, `.md` and `.docx` files up to 2 MB, imported as a new document.
- **Export**: download a document as Markdown (`.md`).
- **Themes**: Light, Dark (pure black background) and Sepia.

## Demo accounts

| Name | Email | Password |
|---|---|---|
| alice | alice+clerk_test@example.com | DocsDemo2026! |
| bob | bob+clerk_test@example.com | DocsDemo2026! |
| carol | carol+clerk_test@example.com | DocsDemo2026! |

If Clerk asks for an email code for these test addresses, the code is `424242`.

### Testing sharing

Use two browser windows: one normal window and one private (incognito) window.

1. In the normal window, sign in as alice, create a document, and open Share.
2. Share it with `bob+clerk_test@example.com` as Editor.
3. In the private window, sign in as bob. The document appears under Shared with me.
4. Type in either window. Both update, and each shows the other user's presence avatar.
5. Change bob's role to Viewer or Commenter from alice's Share dialog. Bob's editor becomes read-only.

## Local setup

Requirements: Node 22, and a free Clerk application (dashboard.clerk.com).

```bash
npm install
cp .env.example .env.local
```

Edit `.env.local` and set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from your Clerk application's API keys. Then:

```bash
npx tsx scripts/seed-clerk.ts   # creates the demo users in Clerk; safe to run again
npm run dev
```

Open http://localhost:3000.

By default the database is a local SQLite file (`DATABASE_URL=file:./local.db`), so no database setup is needed.

## Tests

```bash
npm test
```

Current result: 100 automated tests in 14 files, all passing (vitest).

## Deployment

The app runs as one Node service on Render's free tier, with a Turso database (`DATABASE_URL=libsql://...` and `DATABASE_AUTH_TOKEN=...`). The free tier sleeps when idle, so the first load after a quiet period can take up to a minute.

Auth runs on a Clerk development instance, which shows a development badge.

## Supported file types

Import: `.txt`, `.md`, `.docx`, up to 2 MB. Other types are rejected with "not an accepted file type".
Export: Markdown (`.md`).

## Known limits

- Clerk development instance (shows a development badge).
- Free hosting sleeps when idle.
- Comments are stored as quoted text. They are not highlighted inside the document.
- Version restore is applied by the client that restores it and synced to the other editors.
- No offline editing.
- No suggestion mode (tracked changes you can accept or reject).
- No email invitations. Sharing works with users who have an account.
- Mobile layout is rough: at 390px width the editor toolbar labels run together and the dashboard Delete control sits at the edge.
