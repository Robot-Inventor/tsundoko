CREATE TYPE "public"."tag_rule_field" AS ENUM('content', 'title', 'url');--> statement-breakpoint
CREATE TYPE "public"."tag_rule_logic" AS ENUM('and', 'or');--> statement-breakpoint
CREATE TYPE "public"."tag_rule_operator" AS ENUM('contains', 'matches', 'notContains');--> statement-breakpoint
CREATE TABLE "tag_rules" (
	"field" "tag_rule_field" NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"logic" "tag_rule_logic" NOT NULL,
	"operator" "tag_rule_operator" NOT NULL,
	"position" integer NOT NULL,
	"tag_id" uuid NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tag_rules" ADD CONSTRAINT "tag_rules_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tag_rules_tag_id_position_idx" ON "tag_rules" USING btree ("tag_id","position");