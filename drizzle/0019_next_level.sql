ALTER TABLE "sprint" ADD COLUMN IF NOT EXISTS "endedOn" text;--> statement-breakpoint
UPDATE "sprint" SET "endedOn" = to_char("updatedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Bucharest', 'YYYY-MM-DD') WHERE "active" = false AND "endedOn" IS NULL;--> statement-breakpoint
ALTER TABLE "promise" ADD COLUMN IF NOT EXISTS "kind" text DEFAULT 'do' NOT NULL;--> statement-breakpoint
ALTER TABLE "promise" ADD COLUMN IF NOT EXISTS "cue" text;--> statement-breakpoint
ALTER TABLE "weeklyReview" ADD COLUMN IF NOT EXISTS "changeText" text;--> statement-breakpoint
ALTER TABLE "weeklyReview" ADD COLUMN IF NOT EXISTS "lastChange" text;--> statement-breakpoint
ALTER TABLE "weeklyReview" ADD COLUMN IF NOT EXISTS "shareLine" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "feeling" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL REFERENCES "users"("id"),
	"source" text NOT NULL,
	"externalId" text NOT NULL,
	"day" text NOT NULL,
	"at" text NOT NULL,
	"feelings" json NOT NULL,
	"people" json,
	"places" json,
	"events" json,
	"note" text,
	"sleepHours" real,
	"exerciseMin" real,
	"meditationMin" real,
	"steps" integer,
	"createdAt" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "feeling_userId_source_externalId_idx" ON "feeling" ("userId","source","externalId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "feeling_userId_day_idx" ON "feeling" ("userId","day");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "habitDay" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL REFERENCES "users"("id"),
	"source" text NOT NULL,
	"externalId" text NOT NULL,
	"habit" text NOT NULL,
	"kind" text NOT NULL,
	"day" text NOT NULL,
	"state" text NOT NULL,
	"amount" real,
	"goal" real,
	"unit" text,
	"note" text,
	"createdAt" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "habitDay_userId_source_externalId_idx" ON "habitDay" ("userId","source","externalId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "habitDay_userId_day_idx" ON "habitDay" ("userId","day");
