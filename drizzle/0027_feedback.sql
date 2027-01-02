CREATE TABLE IF NOT EXISTS "feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"supportId" text NOT NULL,
	"kind" text NOT NULL,
	"message" text NOT NULL,
	"pagePath" text,
	"context" json,
	"screenshot" text,
	"status" text DEFAULT 'new' NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "feedback_createdAt_idx" ON "feedback" ("createdAt");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "feedback_userId_idx" ON "feedback" ("userId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "feedback_status_idx" ON "feedback" ("status");

