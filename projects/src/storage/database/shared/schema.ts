import { pgTable, uuid, varchar, text, timestamp, boolean, integer, jsonb, pgEnum } from "drizzle-orm/pg-core";

export const genderEnum = pgEnum("gender", ["male", "female", "other"]);
export const statusEnum = pgEnum("status", ["in_progress", "completed"]);
export const matchStatusEnum = pgEnum("match_status", ["interested", "mutual", "pass"]);
export const crushStatusEnum = pgEnum("crush_status", ["active", "mutual", "expired"]);
export const verificationStatusEnum = pgEnum("verification_status", ["pending", "approved", "rejected"]);

// Onboarding sessions table
export const onboardingSessions = pgTable("onboarding_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  nickname: varchar("nickname", { length: 50 }),
  age: integer("age"),
  gender: genderEnum("gender"),
  status: statusEnum("status").default("in_progress"),
  messages: jsonb("messages").default([]),
  profile: jsonb("profile"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Users table (after onboarding)
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  nickname: varchar("nickname", { length: 50 }),
  age: integer("age"),
  gender: genderEnum("gender"),
  onboardingSessionId: uuid("onboarding_session_id"),
  profile: jsonb("profile"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Match candidates (mock data for demo)
export const matchCandidates = pgTable("match_candidates", {
  id: uuid("id").defaultRandom().primaryKey(),
  nickname: varchar("nickname", { length: 50 }).notNull(),
  age: integer("age").notNull(),
  gender: genderEnum("gender").notNull(),
  avatar: text("avatar"),
  bio: text("bio"),
  profile: jsonb("profile"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Matches table
export const matches = pgTable("matches", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull(),
  candidateId: uuid("candidate_id").notNull(),
  status: matchStatusEnum("status").default("interested"),
  userInterested: boolean("user_interested").default(false),
  candidateInterested: boolean("candidate_interested").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Crushes table (mutual matches)
export const crushes = pgTable("crushes", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull(),
  matchId: uuid("match_id").notNull(),
  status: crushStatusEnum("status").default("active"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Crush conversations
export const crushConversations = pgTable("crush_conversations", {
  id: uuid("id").defaultRandom().primaryKey(),
  crushId: uuid("crush_id").notNull(),
  messages: jsonb("messages").default([]),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Verification documents
export const verificationDocuments = pgTable("verification_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  url: text("url").notNull(),
  status: verificationStatusEnum("status").default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
