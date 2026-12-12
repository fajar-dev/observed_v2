ALTER TABLE "observe"."alert_rules" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "observe"."dashboards" ADD COLUMN "deleted_at" timestamp with time zone;