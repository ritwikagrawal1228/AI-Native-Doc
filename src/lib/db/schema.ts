import { blob, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  color: text("color").notNull(),
});

export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at").notNull(),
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
