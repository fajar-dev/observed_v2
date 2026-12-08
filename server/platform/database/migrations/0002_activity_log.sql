CREATE TABLE "observe"."activity_logs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"actor_id" uuid,
	"actor" jsonb,
	"area" text NOT NULL,
	"action" text NOT NULL,
	"resource_id" uuid,
	"method" text NOT NULL,
	"route" text NOT NULL,
	"status" integer NOT NULL,
	"outcome" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "activity_logs_time_idx" ON "observe"."activity_logs" USING btree ("occurred_at","id");--> statement-breakpoint
CREATE INDEX "activity_logs_actor_time_idx" ON "observe"."activity_logs" USING btree ("actor_id","occurred_at");--> statement-breakpoint
CREATE INDEX "activity_logs_area_time_idx" ON "observe"."activity_logs" USING btree ("area","occurred_at");