ALTER TABLE "bookmarks" ALTER COLUMN "addedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "bookmarks" ALTER COLUMN "addedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "bookmarks" ALTER COLUMN "publishedAt" SET DATA TYPE timestamp (3) with time zone;