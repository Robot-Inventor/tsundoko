-- ALTER TYPE ... ADD VALUE で追加した値は同一トランザクション内で使えないため、型を作り直す。
CREATE TYPE "public"."tag_rule_field_new" AS ENUM('content', 'host', 'title', 'url');--> statement-breakpoint
ALTER TABLE "tag_rules" ALTER COLUMN "field" TYPE "public"."tag_rule_field_new" USING "field"::text::"public"."tag_rule_field_new";--> statement-breakpoint
DROP TYPE "public"."tag_rule_field";--> statement-breakpoint
ALTER TYPE "public"."tag_rule_field_new" RENAME TO "tag_rule_field";
