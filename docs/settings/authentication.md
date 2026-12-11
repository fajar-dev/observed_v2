# Authentication settings and company SSO

Administrators manage sign-in providers under **Settings → Authentication**. The installation has exactly four fixed entries: Google, Microsoft, one custom OpenID Connect (OIDC) provider and one custom SAML 2.0 provider. Names are fixed as **Google**, **Microsoft**, **SAML** and **OIDC**. You can configure, enable or disable these entries; additional providers cannot be created or deleted. Password sign-in remains available.

## Before configuring a provider

1. Set `APP_URL` in the server environment to the installation's public origin, for example `https://monitoring.example.com`. Restart the server after changing it. HTTPS is required except for localhost OIDC development; SAML always requires HTTPS.
2. Open **Settings → Authentication**. The callback address is shown under each provider name, including disabled entries. It is generated from `APP_URL`, rather than request Host or forwarded-host headers.
3. Open the provider by selecting its name or **Actions → Edit**. Labels remain visible; help icons explain less common settings without filling the form with paragraphs.
4. Configure the external identity-provider application with the exact callback address, then save the matching client or SAML settings here.
5. Enable the provider when ready. Test using a separate browser while retaining an administrator password session.

Provider names are read-only API output; configuration requests cannot rename them. The list supports server-side search and the standard table paging controls. Only enabled providers appear on sign-in and under **Profile → Sign-in methods**. Provider secrets and private keys are encrypted using the existing application encryption key. They are not returned in list, detail or public authentication responses. Leave a secret/private-key input blank to keep its saved value; enter a new value to rotate it. Client secrets use the shared password field with an independent show/hide button. Required markers follow the enabled state: disabled providers may be saved as drafts, and an already-saved secret or private key does not need to be re-entered.

## Callback addresses

| Provider | Sign-in callback |
| --- | --- |
| Google | `{APP_URL}/api/auth/sso/google/callback` |
| Microsoft | `{APP_URL}/api/auth/sso/microsoft/callback` |
| Custom OIDC | `{APP_URL}/api/auth/sso/oidc/callback` |
| Custom SAML | `{APP_URL}/api/auth/sso/saml/callback` |

OIDC callbacks use GET with an authorization code and state. The SAML callback uses HTTP-POST with `SAMLResponse` and `RelayState`. Addresses are read-only output, not fields that administrators must repeatedly enter. A stale open editor cannot overwrite a more recently saved revision; close and reopen it if asked to reload.

## Google

1. Create or select a web OAuth client in your Google project.
2. Register the Google callback from the Authentication table as an authorized redirect URI.
3. Enter **Client ID** and **Client secret** in the existing Google entry.
4. Keep the `openid profile email` scopes unless your deployment requires additional supported scopes.
5. Choose whether to allow new Viewer accounts, then enable and save.

Google identities require a verified email claim and a valid signed ID token. Discovery, issuer, audience, PKCE, state and nonce are checked. A matching local email never silently links an existing account.

## Microsoft Entra ID

1. Register a web application in the intended tenant.
2. Register the Microsoft callback from the table.
3. Enter **Tenant ID**, **Client ID** and **Client secret**. Tenant ID must be a specific tenant UUID; `common` and `organizations` are not accepted.
4. Configure `openid profile email` scopes and the necessary email claim in the identity-provider application.
5. Choose the new-account policy, enable and save.

The signed token must belong to the configured tenant. Email and stable subject claims must be available; email alone is not an identity key.

## The single custom OIDC provider

OIDC is the supported custom OAuth-based sign-in protocol. There is one configurable OIDC entry, not a list of arbitrary OAuth clients. It uses authorization code flow with PKCE S256, state, nonce and signed ID-token validation.

1. Register an OIDC client with your company identity provider, such as a compatible Keycloak or enterprise identity service.
2. Register the custom OIDC callback from the table.
3. Enter the exact **Issuer URL** advertised by that provider. Discovery must return matching issuer metadata and signing keys.
4. Enter the client ID, client secret and scopes, including `openid`.
5. Choose **Token endpoint authentication**: Client secret POST or Client secret Basic, matching the client registration.
6. Under **Identity claims**, set the email and display-name claim keys when they differ from `email` and `name`. These are direct claim names, not JSON-path expressions. The immutable identity subject is the standard `sub` claim.
7. **Require verified email** is on by default. The verification claim must be Boolean `true`. Disable this only when the configured, trusted issuer does not expose such a claim and its account-verification policy is understood.
8. Save and test sign-in/linking.

Plain OAuth access tokens without OIDC identity verification, implicit grants and provider-issued role/group mapping are not supported. New-account creation always grants Viewer, never an administrator role from a claim.

## The single custom SAML provider

The SAML entry supports service-provider-initiated sign-in using Redirect AuthnRequest and HTTP-POST response binding.

1. Set an HTTPS `APP_URL`.
2. Enter the **Identity provider entity ID**, **Identity provider sign-in URL** and trusted PEM **Identity provider signing certificate**. Multiple PEM certificates can be pasted together for a planned signing-certificate rollover.
3. Set a stable **Service provider entity ID** matching the audience configured at the IdP.
4. Set **Email attribute** and **Name attribute** to the IdP's direct attribute names. The stable user identity comes from the signed NameID; a persistent NameID is requested.
5. Configure the IdP to sign both the response and assertion. Include the expected audience, bearer Recipient, InResponseTo and validity timestamps.
6. If the IdP requires signed requests, turn on **Sign authentication requests** and enter a matching service-provider PEM signing certificate and private key. SHA-256 algorithms are used. Blank private-key updates retain the existing encrypted key.
7. Save, enable, and use the **Service provider metadata URL** to obtain XML registration details. Metadata contains public identifiers/addresses and an optional public signing certificate, never a private key.
8. Begin a sign-in from Observed and complete it at the IdP.

Metadata is available at `{APP_URL}/api/auth/sso/saml/metadata` for an enabled, configured SAML entry. Responses require a live browser-bound initiated request. Unsolicited IdP-initiated responses, expired requests, incorrect issuer/audience/recipient and replayed assertions are rejected. Request and assertion IDs are stored in PostgreSQL with atomic consumption/expiry so callbacks can reach another application instance. SAML single logout and encrypted assertions are not implemented; sign-out ends the local application session.

## New accounts and explicit linking

**Allow new Viewer accounts** is independent for each provider and is off by default. With it off, only already linked identities can sign in. A user with an existing password account must sign in first, open **Profile → Sign-in methods**, and choose the provider's linking action. The original session must still be valid when the provider returns.

With registration enabled, a new verified provider identity can create a Viewer after first-administrator setup is complete. An email already used by an account cannot create or take over that account. Link explicitly instead. Administrators manage any later role changes through Users.

Provider-managed MFA applies to SSO. The application's optional authenticator challenge applies to password sign-in. SSO still creates the normal application session, with ten-minute access tokens, refresh rotation, revocation and no absolute session-age deadline.

## Changing configuration safely

- Saved changes invalidate pending sign-in flows; start again rather than reusing an old callback.
- Secret or certificate rotation retains account bindings when the issuer/client identity settings remain the same.
- Changing issuer, Microsoft tenant, client ID or SAML identity/audience configuration selects a different identity namespace. Previously linked identities are retained but cannot authenticate as identities from the replacement configuration. Link the new identity explicitly from an existing account; administrators can arrange local password access for provider-only accounts when necessary.
- Disabling a provider blocks new provider sign-ins and linking. It does not silently revoke already-issued application sessions; use Profile/Users session controls when revocation is required.
- Keep the application encryption key with your backups. Changing `OBSERVE_SECRET_KEY` without a credential-migration procedure makes stored configuration unreadable.

## Upgrading from environment-based providers

Provider settings are now database-managed. Old provider environment variables are not read by the application. The schema migration preserves accounts, sessions and existing provider bindings and creates four disabled provider entries. An administrator must enter the previously used credentials in Settings and register the current callback URLs before enabling providers. Do not rely on a first sign-in to import environment secrets.

A one-time, operator-requested configuration copy is an operational action, not part of application startup. No environment-to-database importer or secret-printing endpoint is included. Existing sessions and monitoring data do not need to be reset.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Provider button missing | The fixed entry must be enabled and visible to the current installation |
| Redirect URI rejected | Copy the exact callback under the provider name; check `APP_URL`, scheme and port |
| Callback says sign-in failed | Start a fresh flow in the same browser; review issuer/tenant, registration and signing configuration |
| SAML callback fails after returning from IdP | Check HTTPS, Secure/SameSite=None browser-cookie support, response/assertion signatures, Recipient, audience, request ID and timestamps |
| Cannot configure a second custom provider | There is exactly one OIDC and one SAML entry by design |
| Existing email will not sign in with a new identity | Sign in with the existing account and explicitly link the provider from Profile |
| Issuer replacement no longer recognizes old links | The replacement has a separate namespace; arrange explicit relinking |
| Saved secret input is blank | This is intentional; the API returns presence flags, not saved credentials |

For session/MFA controls, read [Sign-in and profile](../guides/authentication.md). For runtime variables, read [Environment reference](environment.md).
