CREATE TABLE "observe"."auth_providers" (
	"id" text PRIMARY KEY NOT NULL,
	"audit_id" uuid NOT NULL,
	"name" text NOT NULL,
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
ALTER TABLE "observe"."auth_identities" DROP CONSTRAINT "auth_identities_provider_user_id_unique";--> statement-breakpoint
ALTER TABLE "observe"."auth_identities" DROP CONSTRAINT "auth_identities_provider_check";--> statement-breakpoint
ALTER TABLE "observe"."auth_identities" DROP CONSTRAINT "auth_identities_provider_subject_pk";--> statement-breakpoint
ALTER TABLE "observe"."auth_identities" ADD COLUMN "provider_scope" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "observe"."auth_identities" ADD CONSTRAINT "auth_identities_provider_provider_scope_subject_pk" PRIMARY KEY("provider","provider_scope","subject");--> statement-breakpoint
CREATE INDEX "auth_transient_expiry" ON "observe"."auth_transient" USING btree ("expires_at");--> statement-breakpoint
INSERT INTO "observe"."auth_providers" ("id", "audit_id", "name", "kind", "revision", "identity_scope") VALUES
  ('google', '0e619678-9182-4486-ae55-deb90d237b8e', 'Google', 'google', '57f331db-a779-4b0f-ab28-2bf17391bc95', ''),
  ('microsoft', 'e6f7333d-a09b-4406-9e4c-694216be95ad', 'Microsoft', 'microsoft', 'aa82208c-01ec-4670-886d-b234b6a89a84', ''),
  ('oidc', '6a8bd0c0-4c37-4bcf-a095-f250d3779357', 'Custom OIDC', 'oidc', '5254cbdc-657c-491a-9f0b-177853f99065', ''),
  ('saml', '1225c219-cfbc-48f2-88eb-76441cff95f0', 'Custom SAML', 'saml', 'c723cb2b-31eb-4b83-b4ed-b96bbba764bf', '');
--> statement-breakpoint
ALTER TABLE "observe"."auth_identities" ADD CONSTRAINT "auth_identities_provider_auth_providers_id_fk" FOREIGN KEY ("provider") REFERENCES "observe"."auth_providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observe"."auth_identities" ADD CONSTRAINT "auth_identities_provider_provider_scope_user_id_unique" UNIQUE("provider","provider_scope","user_id");