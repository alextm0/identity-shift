CREATE TABLE IF NOT EXISTS "promiseNote" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL REFERENCES "users"("id"),
	"promiseId" text NOT NULL REFERENCES "promise"("id") ON DELETE CASCADE,
	"date" timestamp NOT NULL,
	"text" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "promiseNote_promiseId_date_unique" ON "promiseNote" ("promiseId","date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "promiseNote_userId_date_idx" ON "promiseNote" ("userId","date");
