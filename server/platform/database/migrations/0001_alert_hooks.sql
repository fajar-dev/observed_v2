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
ALTER TABLE "observe"."alert_rules" ADD COLUMN "email_hook_id" uuid;
--> statement-breakpoint
ALTER TABLE "observe"."alert_rules" ADD COLUMN "telegram_hook_id" uuid;
--> statement-breakpoint
CREATE TEMP TABLE observed_hook_routes ON COMMIT DROP AS
WITH routes AS (
  SELECT s.id AS smtp_id, COALESCE((
    SELECT jsonb_agg(address ORDER BY address) FROM (
      SELECT DISTINCT lower(trim(value)) AS address
      FROM jsonb_array_elements_text(COALESCE(r.configuration->'emailRecipients','[]'::jsonb))
    ) addresses
  ), '[]'::jsonb) AS recipients
  FROM observe.smtp_accounts s LEFT JOIN observe.alert_rules r ON r.smtp_account_id=s.id
), distinct_routes AS (SELECT DISTINCT smtp_id,recipients FROM routes)
SELECT smtp_id,recipients,
  CASE WHEN row_number() OVER (PARTITION BY smtp_id ORDER BY recipients::text)=1
    THEN smtp_id ELSE md5('alert-hook:'||smtp_id::text||':'||recipients::text)::uuid END AS hook_id
FROM distinct_routes;
--> statement-breakpoint
INSERT INTO observe.alert_hooks (id,created_at,updated_at,name,type,configuration,credential_ciphertext)
SELECT route.hook_id,s.created_at,s.updated_at,
  CASE WHEN route.hook_id=s.id THEN s.name ELSE left(s.name,100)||' · '||left(route.hook_id::text,8) END,
  'email',jsonb_build_object('host',s.host,'port',s.port,'security',s.security,'username',s.username,
    'fromAddress',s.from_address,'fromName',s.from_name,'recipients',route.recipients),s.password_ciphertext
FROM observed_hook_routes route JOIN observe.smtp_accounts s ON s.id=route.smtp_id;
--> statement-breakpoint
UPDATE observe.alert_rules r SET
  email_hook_id=CASE WHEN jsonb_array_length(route.recipients)>0 THEN route.hook_id ELSE NULL END,
  configuration=(r.configuration-'emailRecipients'-'smtpAccountId')||jsonb_build_object('delivery',
    CASE WHEN jsonb_array_length(route.recipients)>0 THEN jsonb_build_object('method','email','emailHookId',route.hook_id)
    ELSE jsonb_build_object('method','in-app') END),
  runtime=(r.runtime-'notifiedRecipients')||jsonb_build_object('notifiedTargets',COALESCE((
    SELECT jsonb_agg(encode(sha256(convert_to('email:'||route.hook_id::text||':'||lower(trim(value)),'UTF8')),'hex'))
    FROM jsonb_array_elements_text(COALESCE(r.runtime->'notifiedRecipients','[]'::jsonb))
    WHERE route.recipients ? lower(trim(value))
  ),'[]'::jsonb))
FROM observed_hook_routes route
WHERE route.smtp_id=r.smtp_account_id AND route.recipients=COALESCE((
  SELECT jsonb_agg(address ORDER BY address) FROM (
    SELECT DISTINCT lower(trim(value)) AS address FROM jsonb_array_elements_text(COALESCE(r.configuration->'emailRecipients','[]'::jsonb))
  ) addresses
),'[]'::jsonb);
--> statement-breakpoint
UPDATE observe.alert_rules SET
  configuration=(configuration-'emailRecipients'-'smtpAccountId')||jsonb_build_object('delivery',jsonb_build_object('method','in-app')),
  runtime=(runtime-'notifiedRecipients')||jsonb_build_object('notifiedTargets','[]'::jsonb)
WHERE smtp_account_id IS NULL;
--> statement-breakpoint
ALTER TABLE observe.alert_rules DROP COLUMN smtp_account_id;
--> statement-breakpoint
DROP TABLE observe.smtp_accounts;
--> statement-breakpoint
ALTER TABLE "observe"."alert_rules" ADD CONSTRAINT "alert_rules_email_hook_id_alert_hooks_id_fk" FOREIGN KEY ("email_hook_id") REFERENCES "observe"."alert_hooks"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "observe"."alert_rules" ADD CONSTRAINT "alert_rules_telegram_hook_id_alert_hooks_id_fk" FOREIGN KEY ("telegram_hook_id") REFERENCES "observe"."alert_hooks"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "alert_rules_email_hook" ON "observe"."alert_rules" USING btree ("email_hook_id") WHERE "observe"."alert_rules"."email_hook_id" is not null;
--> statement-breakpoint
CREATE INDEX "alert_rules_telegram_hook" ON "observe"."alert_rules" USING btree ("telegram_hook_id") WHERE "observe"."alert_rules"."telegram_hook_id" is not null;
