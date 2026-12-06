ALTER TABLE "user" ADD COLUMN "swipe_action_left" text DEFAULT 'delete' NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "swipe_action_right" text DEFAULT 'archive' NOT NULL;