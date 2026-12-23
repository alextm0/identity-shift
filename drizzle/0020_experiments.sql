ALTER TABLE "sprint" ADD COLUMN IF NOT EXISTS "question" text;--> statement-breakpoint
ALTER TABLE "sprint" ADD COLUMN IF NOT EXISTS "betDays" integer;
