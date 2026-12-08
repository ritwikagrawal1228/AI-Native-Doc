import { blob, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  color: text("color").notNull(),
});

export const documents = sqliteTable("documents", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull().default(""), // sanitized HTML
  ydoc: blob("ydoc", { mode: "buffer" }), // Yjs state, null until first collab session
  ownerId: text("owner_id")
    .notNull()
    .references(() => users.id),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  linkAccess: text("link_access", { enum: ["none", "viewer", "commenter", "editor"] }).notNull().default("none"),
});

export const shares = sqliteTable(
  "shares",
  {
    docId: text("doc_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["editor", "commenter", "viewer"] }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.docId, t.userId] })],
);

export const versions = sqliteTable("versions", {
  id: text("id").primaryKey(),
  docId: text("doc_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  parentId: text("parent_id"),
  hash: text("hash").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  message: text("message").notNull().default(""),
  authorId: text("author_id")
    .notNull()
    .references(() => users.id),
  createdAt: integer("created_at").notNull(),
});

export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  docId: text("doc_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  parentId: text("parent_id"),
  authorId: text("author_id")
    .notNull()
    .references(() => users.id),
  body: text("body").notNull(),
  quote: text("quote"),
  resolved: integer("resolved", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull(),
});

// ponytail: attachment bytes live in the database, 2 MB cap; move to object storage if files get bigger
export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  docId: text("doc_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  data: blob("data", { mode: "buffer" }).notNull(),
  uploaderId: text("uploader_id")
    .notNull()
    .references(() => users.id),
  createdAt: integer("created_at").notNull(),
});
