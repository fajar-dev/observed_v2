# Authentication settings and company SSO

Use **Settings → Authentication** to connect company identities to Observed. Only an **Admin** can change these settings. Google, Microsoft, SAML and OIDC are four fixed entries: their names cannot be changed, and providers cannot be added or deleted. Password sign-in remains available.

![Authentication settings with the four fixed providers and their callback addresses](../assets/screenshots/authentication-settings.png)

*Demonstration configuration. All addresses and identifiers in this guide are examples. Screenshots show the Observed configuration forms, not an external provider's administration console; no live credentials are included.*

## Browse records

Use **List view** or **Grid view** beside Search providers. Both show provider status, new-account policy, callback URL and the Edit action. Switching views does not change provider configuration.

## Choose your provider guide

| Entry | Use it for | Detailed instructions |
| --- | --- | --- |
| Google | Google accounts allowed by your Google application | [Configure Google](authentication/google.md) |
| Microsoft | Accounts in one Microsoft Entra tenant | [Configure Microsoft](authentication/microsoft.md) |
| SAML | A company SAML 2.0 identity provider | [Configure SAML](authentication/saml.md) |
| OIDC | A company OpenID Connect identity provider | [Configure OIDC](authentication/oidc.md) |

Each guide explains provider registration, every visible field, activation, linking, verification, credential rotation and common failures. You can enable several entries together, but there is only one SAML configuration and one custom OIDC configuration.

## Prepare the installation

1. Keep a working administrator password session available while configuring SSO.
2. Ask the installation administrator to set `APP_URL` to the public application origin, such as `https://monitoring.example.com`, and restart the application after a change. This is an environment setting, not a modal field. See [Environment reference](environment.md).
3. Use the same origin consistently in the browser and at the identity provider. Do not include a path, query, fragment or credentials in `APP_URL`. Production origins use HTTPS; localhost HTTP is supported for OIDC development. SAML requires HTTPS.
4. Verify that users can reach the application and the provider's sign-in page. For OIDC, the application server also needs access to discovery, token and signing-key endpoints. Certificate trust, DNS and clock configuration belong to the installation administrator.
5. Sign in as Admin and open **Settings → Authentication**. Copy the callback displayed beneath the relevant provider name.
6. Complete registration at the external provider, then enter the matching configuration in Observed. Use **Enabled** only when the required settings are ready.

## Understand the list

| Column/control | Meaning |
| --- | --- |
| Search providers | Searches the fixed provider names using the server collection endpoint |
| Provider | Fixed name; the line below is the callback derived from `APP_URL` |
| Status | Whether this entry is available for new sign-ins and account linking |
| New accounts | Whether unknown identities can create Viewer accounts or only previously linked identities can sign in |
| Actions → Edit | Opens the same editor as selecting the provider name |
| Rows per page | Standard collection control; there are four entries in total |

The callback line is displayed even when a provider is disabled. It is output to copy into the provider registration, not an editable input.

## Common editor controls

| Control | How to use it |
| --- | --- |
| Enabled | Off keeps the entry unavailable for new sign-ins/linking. You can save an incomplete disabled draft. On requires the provider's required configuration. |
| Allow new Viewer accounts | Off permits sign-in only for identities already linked to application accounts. On also permits eligible unknown identities to create Viewer accounts after initial application setup. It never grants Admin or Editor from provider claims. |
| Client secret/private key | Saved material is never filled back into the form. Blank retains the existing value; a new value replaces it. Presence is indicated through saved-credential help. |
| Help icon | Explains the adjacent setting without replacing its visible label. |
| Save provider | Validates and stores the configuration. It does not perform a real external sign-in or prove that registration, connectivity or claims are correct. |
| Cancel/close | Discards unsaved edits. Sensitive draft inputs are cleared when the editor closes. |

Names and provider types are fixed. There is no Name, Provider type or Public application URL field. If another administrator saves first, a stale edit is rejected; close/reopen the editor and review the latest values before saving again.

## Callback and metadata addresses

For the example origin `https://monitoring.example.com`:

| Entry | Exact callback |
| --- | --- |
| Google | `https://monitoring.example.com/api/auth/sso/google/callback` |
| Microsoft | `https://monitoring.example.com/api/auth/sso/microsoft/callback` |
| SAML | `https://monitoring.example.com/api/auth/sso/saml/callback` |
| OIDC | `https://monitoring.example.com/api/auth/sso/oidc/callback` |

Google, Microsoft and OIDC return an authorization code using GET. SAML returns `SAMLResponse` and `RelayState` using HTTP-POST. Do not append a slash or replace the callback with the sign-in page. Callback scheme, host, port and path must agree with the installation.

SAML metadata is available at `https://monitoring.example.com/api/auth/sso/saml/metadata` after SAML is configured and enabled. The SAML editor displays its **Service provider metadata URL**. See the [SAML guide](authentication/saml.md) for the bootstrap sequence when an IdP asks for metadata before activation.

## Link an existing account

Matching email addresses do **not** link accounts automatically.

1. Sign in using the existing application's password or another working linked provider.
2. Open **Profile → Sign-in methods**.
3. Choose the link action for the enabled provider.
4. Complete sign-in at the provider in the same browser. Select the intended company account if the provider offers several accounts.
5. Return to Profile and check that the provider is linked.
6. Test the provider in a separate browser session before relying on it as your normal sign-in method.

The original application session must still be valid when the provider returns. Revoking it during linking makes that attempt fail. A provider identity already associated with another account cannot be reassigned by matching an email address. There is no provider unlink action in this settings tab.

## Register a new account

1. An Admin enables **Allow new Viewer accounts** for the intended provider.
2. The user starts from the application's sign-in button and authenticates at the provider.
3. Observed validates the provider response and required identity/email claims.
4. If the identity and email are eligible and not already owned by another application account, a new **Viewer** is created.
5. Any later permission change is made by an Admin through **Users**.

With registration off, an unknown identity is denied rather than silently creating an account. With it on, an email already used by a local account still requires explicit linking. The provider's audience, application assignment or access policies should also match the intended organization.

## Sessions, MFA and sign-out

SSO creates the normal application session: access tokens last ten minutes, refresh tokens rotate, and there is no absolute session-age deadline. The browser handles renewal through the existing application session flow.

The application's optional MFA challenge applies to password sign-in. SSO uses the identity provider's authentication policy; configure company MFA there when required. Do not assume that enabling SSO automatically imposes MFA at the provider.

Application sign-out ends the local session; it does not guarantee that the browser has signed out of Google, Microsoft or the company IdP. A subsequent provider sign-in may reuse that provider's existing session. SAML single logout is not implemented.

## Maintain configuration

- **Rotate a secret/key:** replace only the credential when possible, save, test a fresh sign-in, then retire the previous credential according to the provider's process. Blank does not delete a saved credential.
- **Change issuer/tenant/client:** treat this as an identity replacement. Existing account links remain stored but belong to their prior identity namespace. Arrange local access and explicit relinking before switching.
- **Disable a provider:** new SSO starts and linking are blocked. Existing application sessions are not automatically revoked; use the normal session controls if revocation is intended.
- **Change APP_URL:** restart, update every enabled provider's registered callback and any SAML metadata/ACS registration, then begin fresh sign-in attempts.
- **Recover from a failed change:** use the retained password Admin session, restore the intended values, and start a new flow. Saved changes invalidate pending sign-in flows; an old browser tab is not a valid retest.

Backups need the database and its matching application encryption key. See [Backup and recovery](../operations/backup-and-recovery.md); do not place secrets in screenshots, tickets or public documentation.

## Common troubleshooting

| Symptom | Next step |
| --- | --- |
| Authentication tab missing | Confirm the account is Admin; Editors/Viewers cannot administer providers. |
| Provider button missing | Confirm Enabled is on and refresh sign-in/Profile after saving. |
| Provider rejects the redirect | Compare the callback under the provider name with the external registration, including scheme, port, path and trailing slash. |
| Save succeeds but sign-in fails | Save checks configuration structure; use the specific provider guide to verify registration, claims, signatures and connectivity. |
| Existing email cannot sign in with SSO | Sign in through the existing method and link explicitly from Profile. |
| New account is denied | Review Allow new Viewer accounts, email ownership and provider-side assignment/audience restrictions. |
| Callback fails after a long pause or replay | Start a new attempt from Observed in the same browser; initiated flows expire after ten minutes and are consumed once. |
| Secret input is blank after reopening | Expected: stored secrets are not returned. Leave blank to retain them. |
| Old provider links stop working after a configuration switch | The new issuer/client has a different identity namespace; follow the relinking plan. |
| Need two SAML or two OIDC providers | Unsupported: each custom protocol has one fixed configuration. |

## Installation baseline and older development databases

The current unreleased schema starts from one fresh baseline with four disabled providers. Old Google/Microsoft environment keys are not read at runtime. There is no automatic credential importer, legacy identity adoption or automatic database reset on startup. An older development database needs an explicitly authorized, backed-up operator transition; do not replace its migration journal during a routine upgrade. See [Database architecture](../architecture/database.md) for baseline rules.

Continue with [Google](authentication/google.md), [Microsoft](authentication/microsoft.md), [SAML](authentication/saml.md), or [OIDC](authentication/oidc.md). For account security controls, see [Sign-in and profile](../guides/authentication.md).
