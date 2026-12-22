ALTER TABLE "promise" ADD COLUMN IF NOT EXISTS "color" text;--> statement-breakpoint
ALTER TABLE "promise" ADD COLUMN IF NOT EXISTS "icon" text;--> statement-breakpoint
ALTER TABLE "promise" ADD COLUMN IF NOT EXISTS "view" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "settings" json;
