# Collaborative Document Editor

A web app for writing documents together in real time. Sign up, create a document, share it with other users by role, and edit it at the same time as them. You can see who else is in the document, comment on passages, keep version history, and restore earlier versions.

- Live URL: [FILL: live URL]
- Video walkthrough: [FILL: video URL]

## Features

- **Auth**: sign up, log in, log out. Sessions last 7 days.
- **Documents**: create, rename, edit and delete your own documents. See the documents you own and the ones shared with you.
- **Rich text**: a Tiptap editor with a toolbar.
- **Real-time co-editing**: several people edit the same document at once. Changes sync live over a WebSocket.
- **Presence**: avatars show who is in the document now.
- **Comments**: comment threads on a document, resolve them, delete your own (owners can delete any).
- **Version history**: named snapshots of a document. Restore any earlier version; the restore is itself saved as a new version.
- **Sharing with roles**:
  - **Owner**: full control, including sharing and deleting.
  - **Editor**: reads and edits the document, comments.
  - **Commenter**: reads and comments, cannot edit.
  - **Viewer**: reads only.
- **Import**: `.txt`, `.md` and `.docx` files up to 2 MB, imported as a new document.
- **Export**: download a document as Markdown (`.md`). HTML export is also available through the API.

## Demo accounts

| Name | Email | Password |
|---|---|---|
| alice | alice@example.com | demo1234 |
| bob | bob@example.com | demo1234 |
| carol | carol@example.com | demo1234 |

The accounts are seeded when the app starts.

### Testing sharing with two windows

1. Open the app in one browser window and log in as alice.
2. Create a document, open it, and click Share.
3. Share it with `bob@example.com` as Editor.
4. Open a private (incognito) window, log in as bob, and open the document from the dashboard.
5. Type in either window. Both windows update, and each shows the other user's presence avatar.
6. Change bob's role to Viewer or Commenter from alice's Share dialog, then check that bob's editor is read-only.

## Local setup

Requirements: Node 22.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000.

The default `.env` uses a local SQLite file (`DATABASE_URL=file:./local.db`), so no database setup is needed.

## Tests

```bash
npm test
```

Current result: [FILL: test count] tests passing.

## Deployment

The app runs as one Node service on the Render free tier, using a Turso database (`DATABASE_URL=libsql://...` and `DATABASE_AUTH_TOKEN=...`). The free tier sleeps when idle, so the first load after a quiet period can take up to a minute.

## Supported file types

Import: `.txt`, `.md`, `.docx`, up to 2 MB.
Export: Markdown (`.md`).

## Known limits

- No suggestion mode (tracked changes you can accept or reject).
- No offline editing. The editor needs a connection.
- No email invitations. Sharing works only with users who already have an account.
- Comments are attached to a document, not highlighted inside the text.
