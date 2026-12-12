# Configure custom OIDC sign-in

Use the fixed **OIDC** entry for a company OpenID Connect identity provider. There is one custom OIDC entry. It uses authorization code flow with PKCE S256 and a signed ID token; a plain OAuth access token is not sufficient. Start with the [Authentication preparation checklist](../authentication.md#prepare-the-installation).

![OIDC editor with issuer, client credentials, scopes and token authentication](../../assets/screenshots/authentication-oidc.png)

*Demonstration form. The issuer/client are examples and the saved secret is not shown.*

## 1. Agree the registration with your identity administrator

Give the administrator the callback shown below **OIDC** in Settings, for example `https://monitoring.example.com/api/auth/sso/oidc/callback`. Ask for:

- The exact issuer URL, including any realm/path.
- A confidential web client that supports authorization code flow and PKCE S256.
- Its client ID and secret, and the supported secret authentication method.
- Permission to request `openid profile email`.
- The signed ID-token claim names for stable subject, email, display name and email verification.
- The accounts/groups assigned to the external application and any provider-side MFA policy.

For a Keycloak-style issuer, an illustrative value is `https://identity.example.com/realms/structures`. The server URL alone is not the realm issuer. Do not enter its authorization endpoint, token endpoint or discovery document URL in **Issuer URL**. OIDC discovery supplies endpoint and key metadata. For provider-specific client and mapper controls, consult the [Keycloak administration guide](https://www.keycloak.org/docs/latest/server_admin/index.html#_oidc_clients) or your provider's equivalent documentation.

Observed does not request client-credentials machine access, implicit flow, an API bearer token or a password grant for user sign-in. Provider roles/groups do not become application Admin/Editor roles.

## 2. Complete the main form

| Field/control | Value and effect |
| --- | --- |
| Enabled | Off while preparing a draft; on makes OIDC available after required configuration is complete |
| Allow new Viewer accounts | Choose whether eligible unknown identities can create Viewers; off requires an existing link |
| Issuer URL | Exact HTTPS issuer advertised in discovery, including its path; HTTP is limited to localhost development |
| Client ID | The registered confidential web client's ID |
| Client secret | Matching secret; blank retains a previously saved secret |
| Scopes | Space-separated scopes, normally `openid profile email`; `openid` is required |
| Token endpoint authentication | Client secret POST or Client secret Basic, matching the registration |
| Identity claims | Expand to customize direct identity claim names and email verification |

**Client secret POST** sends the client credentials in the token request body. **Client secret Basic** uses HTTP Basic client authentication at the token endpoint. Choose the method registered with the IdP; it is not a preference for how users enter passwords. Neither method changes the user's sign-in screen. Certificate/private-key client authentication is not exposed by this form.

Discovery, token and signing-key requests run from the application server. If the browser can open the IdP but Observed cannot finish authentication, check server-side DNS, outbound connectivity, TLS trust and discovery metadata with the installation administrator.

## 3. Map identity claims

![Expanded OIDC Identity claims controls](../../assets/screenshots/authentication-oidc-claims.png)

*Lower portion of the OIDC editor after expanding Identity claims. No identity token or private credential is displayed.*

| Control | Default | Explanation |
| --- | --- | --- |
| Email claim | `email` | A direct claim containing a valid email address |
| Name claim | `name` | A direct display-name claim; a missing usable name falls back to email |
| Verified email claim | `email_verified` | Direct Boolean verification claim used when verification is required |
| Require verified email | On | The configured verification claim must be Boolean `true` |

The immutable identity key is the standard `sub` claim. Email and display name are not replacement subject keys. Claim entries are literal top-level names, not expressions such as `profile.email` to traverse a nested object.

For an IdP that emits `mail`, `displayName` and `mailVerified`, set those three claim fields accordingly. Its signed ID token could contain the following illustrative identity fields:

```json
{
  "sub": "stable-company-identity",
  "mail": "engineer@example.com",
  "displayName": "Example Engineer",
  "mailVerified": true
}
```

This is a claim example, not a complete usable token. Strings such as `"true"` and numeric `1` do not satisfy Boolean verification. If your issuer does not supply a verification claim, first review its account/email-verification policy. Only then decide whether to disable **Require verified email**. Disabling this control does not bypass token signature, issuer, audience, state, nonce or PKCE checks.

## 4. Save, link and test

1. Confirm the exact callback is registered at the IdP and the issuer/client/secret belong together.
2. Review claim mapping and choose the registration policy.
3. Enable OIDC and select **Save provider**. Save validates configuration structure; it does not authenticate a real test user.
4. For an existing local account, sign in with its working method and link OIDC from **Profile → Sign-in methods**.
5. In another browser session, choose **Continue with OIDC** on Observed, complete the provider flow and verify the returned account and role.
6. If registration is enabled, separately verify a permitted new identity creates a Viewer. If registration is off, verify an unknown identity is denied.
7. Keep the original administrator password session until the new flow is verified.

Begin from Observed, complete the flow in the same browser and avoid reusing a callback. Flows expire after ten minutes and can be consumed once. Changes saved while a flow is pending invalidate that flow.

## 5. Maintain the connection

Rotate a secret without changing issuer/client when the identity provider permits. Enter the new secret, save, test a fresh sign-in and retire the old credential according to the IdP process. Blank input keeps the saved secret.

Replacing issuer or client ID changes the identity namespace; existing links are not treated as identities from the new registration. Arrange local password access and explicit relinking before switching. Disabling OIDC blocks new sign-ins/linking but does not revoke existing local sessions automatically.

## Troubleshooting OIDC

| Symptom | What to inspect |
| --- | --- |
| Issuer URL rejected | Use a permitted HTTPS URL; do not include URL credentials, query or fragment. |
| Discovery fails | Exact issuer/realm path, reachable discovery metadata and matching issuer value |
| `invalid_client` or token authentication failure | Correct client/secret and the matching POST/Basic registration |
| Callback rejected after provider login | New same-browser flow, callback registration, issuer/audience, token signature and clock |
| Valid login but no application identity | Stable `sub`, valid email, direct claim names and registration/linking policy |
| Verification failure | Correct verification claim containing Boolean `true`, not a string |
| Same email already exists | Link from the existing account's Profile; no automatic email takeover/link occurs |
| Group membership does not grant Editor | Application roles are administered in Users; provider role mapping is unsupported |
| Login fails after client replacement | Restore the intended configuration or follow the explicit relinking plan |

Return to [Authentication settings](../authentication.md) for sessions, sign-out and common recovery.
