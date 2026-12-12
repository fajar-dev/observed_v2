CREATE TABLE "observe"."auth_identities" (
	"provider" text NOT NULL,
	"subject" text NOT NULL,
	"provider_scope" text DEFAULT '' NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "auth_identities_provider_provider_scope_subject_pk" PRIMARY KEY("provider","provider_scope","subject"),
	CONSTRAINT "auth_identities_provider_provider_scope_user_id_unique" UNIQUE("provider","provider_scope","user_id")
);
--> statement-breakpoint
CREATE TABLE "observe"."auth_mfa" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"version" uuid NOT NULL,
	"secret_ciphertext" text,
	"pending_ciphertext" text,
	"pending_expires_at" timestamp with time zone,
	"pending_password_hash" text,
	"last_totp_step" bigint,
	"recovery_hashes" text[] DEFAULT '{}'::text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "observe"."auth_mfa_challenges" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"password_hash" text NOT NULL,
	"mfa_version" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"remember_me" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "observe"."auth_refresh_tokens" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"consumed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "observe"."auth_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	"user_agent" text NOT NULL,
	"remember_me" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "observe"."auth_setup" (
	"singleton" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_setup_singleton_check" CHECK ("observe"."auth_setup"."singleton")
);
--> statement-breakpoint
CREATE TABLE "observe"."auth_throttles" (
	"key" text PRIMARY KEY NOT NULL,
	"attempts" integer NOT NULL,
	"resets_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "observe"."users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"password_hash" text,
	"realtime_alert_toasts" boolean DEFAULT true NOT NULL,
	"mfa_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_sign_in_at" timestamp with time zone,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_email_check" CHECK ("observe"."users"."email" = lower("observe"."users"."email")),
	CONSTRAINT "users_role_check" CHECK ("observe"."users"."role" in ('admin','editor','viewer'))
);
--> statement-breakpoint
CREATE TABLE "observe"."alert_hooks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"configuration" jsonb NOT NULL,
	"credential_ciphertext" text,
	CONSTRAINT "alert_hooks_type_check" CHECK ("observe"."alert_hooks"."type" in ('email','telegram')),
	CONSTRAINT "alert_hooks_configuration_check" CHECK (jsonb_typeof("observe"."alert_hooks"."configuration") = 'object')
);
--> statement-breakpoint
CREATE TABLE "observe"."alert_rules" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"data_source_id" uuid NOT NULL,
	"folder_name" text,
	"email_hook_id" uuid,
	"telegram_hook_id" uuid,
	"enabled" boolean NOT NULL,
	"next_evaluation_at" timestamp with time zone DEFAULT now() NOT NULL,
	"evaluation_interval" integer NOT NULL,
	"configuration" jsonb NOT NULL,
	"runtime" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "alert_rules_evaluation_interval_check" CHECK ("observe"."alert_rules"."evaluation_interval" between 30 and 86400),
	CONSTRAINT "alert_rules_configuration_check" CHECK (jsonb_typeof("observe"."alert_rules"."configuration") = 'object'),
	CONSTRAINT "alert_rules_runtime_check" CHECK (jsonb_typeof("observe"."alert_rules"."runtime") = 'object')
);
--> statement-breakpoint
CREATE TABLE "observe"."dashboard_data_sources" (
	"dashboard_id" uuid NOT NULL,
	"data_source_id" uuid NOT NULL,
	CONSTRAINT "dashboard_data_sources_dashboard_id_data_source_id_pk" PRIMARY KEY("dashboard_id","data_source_id")
);
--> statement-breakpoint
CREATE TABLE "observe"."dashboard_folders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "dashboard_folders_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "observe"."dashboard_versions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"dashboard_id" uuid NOT NULL,
	"snapshot" jsonb NOT NULL,
	CONSTRAINT "dashboard_versions_snapshot_check" CHECK (jsonb_typeof("observe"."dashboard_versions"."snapshot") = 'object')
);
--> statement-breakpoint
CREATE TABLE "observe"."dashboards" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"folder_name" text,
	"revision" integer DEFAULT 1 NOT NULL,
	"definition" jsonb NOT NULL,
	CONSTRAINT "dashboards_revision_check" CHECK ("observe"."dashboards"."revision" > 0),
	CONSTRAINT "dashboards_definition_check" CHECK (jsonb_typeof("observe"."dashboards"."definition") = 'object')
);
--> statement-breakpoint
CREATE TABLE "observe"."data_sources" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"query_language" text NOT NULL,
	"organization" text DEFAULT '' NOT NULL,
	"database_name" text NOT NULL,
	"username" text DEFAULT '' NOT NULL,
	"credential_ciphertext" text,
	CONSTRAINT "data_sources_query_language_check" CHECK ("observe"."data_sources"."query_language" in ('flux','influxql'))
);
--> statement-breakpoint
CREATE TABLE "observe"."alert_notifications" (
	"id" uuid PRIMARY KEY NOT NULL,
	"sequence" bigint GENERATED ALWAYS AS IDENTITY (sequence name "observe"."alert_notifications_sequence_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"alert_rule_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"payload" jsonb NOT NULL,
	CONSTRAINT "alert_notifications_sequence_unique" UNIQUE("sequence"),
	CONSTRAINT "alert_notifications_payload_check" CHECK (jsonb_typeof("observe"."alert_notifications"."payload") = 'object')
);
--> statement-breakpoint
CREATE TABLE "observe"."activity_logs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"actor_id" uuid,
	"actor" jsonb,
	"area" text NOT NULL,
	"action" text NOT NULL,
	"changes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"resource_id" uuid,
	"method" text NOT NULL,
	"route" text NOT NULL,
	"status" integer NOT NULL,
	"outcome" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "observe"."auth_providers" (
	"id" text PRIMARY KEY NOT NULL,
	"audit_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"allow_signup" boolean DEFAULT false NOT NULL,
	"revision" uuid NOT NULL,
	"identity_scope" text NOT NULL,
	"settings_ciphertext" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_providers_fixed_kind" CHECK ("observe"."auth_providers"."id" in ('google','microsoft','oidc','saml') and "observe"."auth_providers"."kind" = "observe"."auth_providers"."id")
);
--> statement-breakpoint
CREATE TABLE "observe"."auth_transient" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "observe"."auth_identities" ADD CONSTRAINT "auth_identities_provider_auth_providers_id_fk" FOREIGN KEY ("provider") REFERENCES "observe"."auth_providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."auth_identities" ADD CONSTRAINT "auth_identities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "observe"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."auth_mfa" ADD CONSTRAINT "auth_mfa_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "observe"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."auth_mfa_challenges" ADD CONSTRAINT "auth_mfa_challenges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "observe"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."auth_refresh_tokens" ADD CONSTRAINT "auth_refresh_tokens_session_id_auth_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "observe"."auth_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "observe"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."alert_rules" ADD CONSTRAINT "alert_rules_data_source_id_data_sources_id_fk" FOREIGN KEY ("data_source_id") REFERENCES "observe"."data_sources"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."alert_rules" ADD CONSTRAINT "alert_rules_folder_name_dashboard_folders_name_fk" FOREIGN KEY ("folder_name") REFERENCES "observe"."dashboard_folders"("name") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "observe"."alert_rules" ADD CONSTRAINT "alert_rules_email_hook_id_alert_hooks_id_fk" FOREIGN KEY ("email_hook_id") REFERENCES "observe"."alert_hooks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."alert_rules" ADD CONSTRAINT "alert_rules_telegram_hook_id_alert_hooks_id_fk" FOREIGN KEY ("telegram_hook_id") REFERENCES "observe"."alert_hooks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."dashboard_data_sources" ADD CONSTRAINT "dashboard_data_sources_dashboard_id_dashboards_id_fk" FOREIGN KEY ("dashboard_id") REFERENCES "observe"."dashboards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."dashboard_data_sources" ADD CONSTRAINT "dashboard_data_sources_data_source_id_data_sources_id_fk" FOREIGN KEY ("data_source_id") REFERENCES "observe"."data_sources"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."dashboard_versions" ADD CONSTRAINT "dashboard_versions_dashboard_id_dashboards_id_fk" FOREIGN KEY ("dashboard_id") REFERENCES "observe"."dashboards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."dashboards" ADD CONSTRAINT "dashboards_folder_name_dashboard_folders_name_fk" FOREIGN KEY ("folder_name") REFERENCES "observe"."dashboard_folders"("name") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "auth_mfa_challenges_expiry" ON "observe"."auth_mfa_challenges" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "auth_mfa_challenges_user" ON "observe"."auth_mfa_challenges" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "auth_refresh_session" ON "observe"."auth_refresh_tokens" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "auth_sessions_user" ON "observe"."auth_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "alert_rules_next_evaluation" ON "observe"."alert_rules" USING btree ("next_evaluation_at") WHERE "observe"."alert_rules"."enabled";--> statement-breakpoint
CREATE INDEX "alert_rules_email_hook" ON "observe"."alert_rules" USING btree ("email_hook_id") WHERE "observe"."alert_rules"."email_hook_id" is not null;--> statement-breakpoint
CREATE INDEX "alert_rules_telegram_hook" ON "observe"."alert_rules" USING btree ("telegram_hook_id") WHERE "observe"."alert_rules"."telegram_hook_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "dashboard_folders_name_normalized" ON "observe"."dashboard_folders" USING btree (lower("name"));--> statement-breakpoint
CREATE INDEX "dashboard_versions_lookup" ON "observe"."dashboard_versions" USING btree ("dashboard_id","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "dashboards_updated" ON "observe"."dashboards" USING btree ("updated_at" DESC NULLS LAST,"id");--> statement-breakpoint
CREATE INDEX "activity_logs_time_idx" ON "observe"."activity_logs" USING btree ("occurred_at","id");--> statement-breakpoint
CREATE INDEX "activity_logs_actor_time_idx" ON "observe"."activity_logs" USING btree ("actor_id","occurred_at");--> statement-breakpoint
CREATE INDEX "activity_logs_area_time_idx" ON "observe"."activity_logs" USING btree ("area","occurred_at");--> statement-breakpoint
CREATE INDEX "auth_transient_expiry" ON "observe"."auth_transient" USING btree ("expires_at");
--> statement-breakpoint
INSERT INTO "observe"."auth_providers" ("id", "audit_id", "kind", "revision", "identity_scope") VALUES
  ('google', gen_random_uuid(), 'google', gen_random_uuid(), ''),
  ('microsoft', gen_random_uuid(), 'microsoft', gen_random_uuid(), ''),
  ('saml', gen_random_uuid(), 'saml', gen_random_uuid(), ''),
  ('oidc', gen_random_uuid(), 'oidc', gen_random_uuid(), '');
