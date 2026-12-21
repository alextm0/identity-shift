ALTER TABLE "dailyLog" ADD COLUMN IF NOT EXISTS "proof" text;--> statement-breakpoint
ALTER TABLE "dailyLog" ADD COLUMN IF NOT EXISTS "noticed" text;--> statement-breakpoint
ALTER TABLE "dailyLog" ALTER COLUMN "energy" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "sprint" ADD COLUMN IF NOT EXISTS "decision" text;--> statement-breakpoint
ALTER TABLE "sprint" ADD COLUMN IF NOT EXISTS "decisionNote" text;
