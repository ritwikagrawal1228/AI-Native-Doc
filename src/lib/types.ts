// Shared contract. Every lane codes against these shapes. Do not change without the lead.
export type Role = "owner" | "editor" | "commenter" | "viewer";
export type ShareRole = Exclude<Role, "owner">;
export type LinkAccess = "none" | ShareRole; // what any signed-in user with the link gets
export type Action = "read" | "comment" | "edit" | "share" | "delete";

export interface User {
  id: string;
  name: string;
  email: string;
  color: string; // presence colour, hex
}

export interface DocSummary {
  id: string;
  title: string;
  updatedAt: number; // epoch ms
  ownerId: string;
  ownerName: string;
  role: Role; // the current user's role on this document
}

export interface Doc extends DocSummary {
  content: string; // sanitized HTML, kept current by the collab server and PATCH
  createdAt: number;
  linkAccess: LinkAccess;
}

export interface Share {
  userId: string;
  name: string;
  email: string;
  role: ShareRole;
}

export interface VersionSummary {
  id: string;
  parentId: string | null;
  hash: string; // sha256 of title + content, hex
  title: string;
  message: string;
  authorId: string;
  authorName: string;
  createdAt: number;
}

export interface Version extends VersionSummary {
  content: string;
}

export interface Comment {
  id: string;
  parentId: string | null; // null for the root of a thread
  authorId: string;
  authorName: string;
  body: string;
  quote: string | null; // the selected text a root comment is anchored to
  resolved: boolean; // meaningful on roots only
  createdAt: number;
}

export interface CommentThread extends Comment {
  replies: Comment[];
}

export interface ApiError {
  error: string;
}

export const MAX_TITLE_LENGTH = 200;
export const MAX_CONTENT_BYTES = 1_000_000;
export const MAX_COMMENT_LENGTH = 2000;
export const MAX_UPLOAD_BYTES = 2_000_000;
export const MIN_PASSWORD_LENGTH = 8;
export const IMPORT_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export const SESSION_COOKIE = "session";
export const COLLAB_PATH = "/collab"; // WebSocket path; the Yjs document name is the document id
