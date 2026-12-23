ALTER TABLE "promise" ADD COLUMN IF NOT EXISTS "target" integer;--> statement-breakpoint
ALTER TABLE "promise" ADD COLUMN IF NOT EXISTS "unit" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "promiseAmount" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL REFERENCES "users"("id"),
	"promiseId" text NOT NULL REFERENCES "promise"("id") ON DELETE CASCADE,
	"date" timestamp NOT NULL,
	"amount" integer NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "promiseAmount_promiseId_date_unique" ON "promiseAmount" ("promiseId","date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "promiseAmount_userId_date_idx" ON "promiseAmount" ("userId","date");
