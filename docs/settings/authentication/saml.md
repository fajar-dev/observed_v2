# Configure SAML sign-in

Use the fixed **SAML** entry for a company SAML 2.0 identity provider. Observed is the **service provider (SP)**; your company system is the **identity provider (IdP)**. There is one SAML configuration, with service-provider-initiated sign-in: users begin from Observed, are redirected to the IdP, and return through an HTTP-POST callback.

You need Admin access in Observed, an IdP administrator and an HTTPS application origin. Complete the [shared preparation checklist](../authentication.md#prepare-the-installation) first.

![SAML editor with identity identifiers, attribute mapping and certificate input](../../assets/screenshots/authentication-saml.png)

*Demonstration form. Certificate inputs are deliberately empty to show their placement. Supply your trusted certificates before activation; no private key is published in these screenshots.*

## 1. Exchange registration information

Agree these values with the IdP administrator before editing:

| Information | Direction | Example |
| --- | --- | --- |
| SP entity ID/audience | Observed configuration → IdP | `https://monitoring.example.com/saml` |
| Assertion Consumer Service (ACS) | Callback under SAML → IdP | `https://monitoring.example.com/api/auth/sso/saml/callback` |
| ACS binding | Observed → IdP | HTTP-POST |
| IdP entity ID | IdP → Observed | The exact issuer from IdP configuration/metadata |
| IdP sign-in URL | IdP → Observed | The Redirect-binding SSO endpoint |
| IdP signing certificate | IdP → Observed | Trusted PEM X.509 certificate(s) |
| User attributes | IdP → Observed | Direct email and name attribute keys |
| Request signing requirement | IdP policy → Observed | Whether Observed must sign AuthnRequest messages |

The SP entity ID is an identifier, not necessarily a page users visit. Keep it stable and use exactly the same audience at both ends. The ACS URL is the callback generated from `APP_URL`; do not use the sign-in page or the metadata address as ACS.

## 2. Configure the IdP application

Create the SAML application/client using your IdP's administration workflow. Set the agreed SP entity ID, exact ACS and HTTP-POST response binding. Configure a stable user NameID, the email/name attributes and the required audience/recipient/request correlation.

Both the SAML **response and assertion must be signed** with the trusted IdP signing key. As one provider-specific example, Keycloak exposes separate **Sign documents** and **Sign assertions** controls; **Client signature required** refers to signatures on requests from the SP, not a substitute for signing the IdP response. Its [SAML administration reference](https://www.keycloak.org/docs/latest/server_admin/index.html#_saml_clients) describes those controls. Other IdPs may use different names.

Observed requests persistent NameID. Do not substitute an unstable per-login identity or depend on email matching to link accounts. Configure access/assignment and company MFA at the IdP as required for your organization.

## 3. Complete the SAML fields

Open **Settings → Authentication → SAML**.

| Field/control | How to fill it |
| --- | --- |
| Enabled | Keep off while gathering configuration; turn on when the required settings are complete |
| Allow new Viewer accounts | Off requires an existing link; on permits eligible unknown identities to create Viewers |
| Service provider metadata URL | Read-only address derived from `APP_URL`; see the bootstrap sequence below |
| Identity provider entity ID | Exact IdP issuer identifier; do not guess it from a display name |
| Identity provider sign-in URL | The IdP's Redirect-binding SSO URL |
| Service provider entity ID | Stable SP identifier matching the IdP audience |
| Email attribute | Direct attribute key supplying a valid email, normally `email` |
| Name attribute | Direct display-name attribute key, normally `name`; missing usable name falls back to email |
| Identity provider signing certificate | Trusted PEM certificate, including BEGIN/END CERTIFICATE lines |
| Sign authentication requests | Turn on only when the IdP requires signed AuthnRequest messages |
| Service provider signing certificate | Public PEM certificate for the SP request-signing key; shown when signing is on |
| Service provider private key | Matching private PEM key for SP request signing; shown when signing is on |

Email/name entries are attribute names, not JSON paths or labels for the sign-in button. A signed NameID supplies the stable identity key. Never paste the IdP's private signing key into Observed: Observed needs its public signing certificate for verification.

For planned IdP signing-certificate rollover, multiple PEM certificates can be pasted together in the IdP certificate field. Verify which certificates the IdP actually uses, test the replacement, and retire old trust according to the company's process.

## 4. Configure optional request signing

![Lower SAML form with request signing enabled and empty private-key input](../../assets/screenshots/authentication-saml-signing.png)

*Lower portion of the form after enabling Sign authentication requests. The key remains blank; use a private secure channel to obtain a real matching key.*

When signing is required:

1. Obtain the SP's matching PEM signing certificate and private key using your installation's approved credential process.
2. Turn **Sign authentication requests** on.
3. Paste the public SP certificate and its matching private key into the corresponding fields.
4. Register the SP public signing certificate at the IdP, using metadata where supported.
5. Save and test a fresh initiated flow.

The application uses SHA-256 for signed requests and checks that the entered certificate and key match. The key is encrypted at rest and never returned in detail or metadata responses. Blank on a later edit retains the saved key; it does not erase it. The IdP signing certificate and SP signing certificate serve opposite directions of trust and are not interchangeable.

## 5. Obtain metadata without a registration deadlock

The editor always shows the **Service provider metadata URL**, but XML is served only when SAML is configured and enabled.

If the IdP can register values manually:

1. Enter the SP entity ID and ACS manually at the IdP.
2. Obtain its entity ID, SSO URL, signing certificate and attribute mapping.
3. Save the complete configuration in Observed and enable it.
4. Open the metadata URL, import/compare its public values at the IdP and verify registration.

If the IdP asks for metadata first, give its administrator the SP entity ID and ACS to establish the registration/bootstrap configuration, or ask for its supported manual-registration workflow. A disabled/incomplete provider does not publish a placeholder XML document. Do not invent a working metadata response by omitting required trust settings.

Metadata contains the SP's public entity/address details and optional public signing certificate, never the private key. Preserve its exact HTTPS addresses through any proxy.

## 6. Activate and verify

1. Confirm HTTPS, issuer, audience, ACS, attribute names and both IdP signatures.
2. Enable SAML, choose the new-account policy and select **Save provider**. Save is configuration validation, not an IdP login test.
3. For an existing local account, sign in with its working method and link SAML from **Profile → Sign-in methods**.
4. In a separate browser session, start with **Continue with SAML** in Observed. Complete the IdP login without changing browsers.
5. Confirm return to the correct application account and its expected role. If testing new-account creation, verify the created role is Viewer.
6. Keep the working password Admin session until sign-in and linking succeed.

The callback needs the initiated request and a browser-bound flow cookie. HTTPS and support for the cross-site Secure/SameSite=None return cookie are necessary for the POST flow. Flow state expires after ten minutes and can be consumed once. The application also validates assertion age/validity, signatures, issuer, audience, Recipient and InResponseTo; keep system clocks synchronized. Do not treat a maximum age as permission to extend expired IdP assertions.

## 7. Understand supported boundaries

- Begin from Observed; unsolicited IdP-initiated assertions are rejected.
- SAML response/assertion signatures are required, even when request signing is off.
- Encrypted assertions and SAML single logout are not implemented.
- Provider attributes do not grant application roles. New accounts are Viewers; Admin manages later role changes.
- Matching an existing email does not link an account. Link explicitly from a valid existing session.
- Application sign-out does not promise to terminate the IdP's browser session.

## 8. Rotate certificates or replace the IdP

Coordinate IdP certificate changes and test the new signing chain before removing old trust. For SP request-key rotation, enter a matching new public certificate/private key, update the IdP registration and verify a new flow. Existing pending flows must be restarted after saving configuration.

Changing the IdP entity ID or SP audience selects a different identity namespace. Prepare a local access path and explicit relinking; an identity from the replacement configuration must not take over an older account. Disabling SAML blocks new sign-ins/linking without automatically revoking current local sessions.

## Troubleshooting SAML

| Symptom | Next check |
| --- | --- |
| Save demands HTTPS | Set an HTTPS `APP_URL` and restart; localhost HTTP is not a SAML exception. |
| Metadata is unavailable | Complete required configuration and enable SAML; copy the URL from the editor. |
| IdP says ACS or audience is invalid | Compare the exact callback and SP entity ID at both ends. |
| Response returns but is rejected | Verify both signatures, trusted certificate, issuer/audience, Recipient, InResponseTo, clock and validity timestamps. |
| Browser-bound state is missing | Start again from Observed in the same browser; inspect HTTPS/cookie policy with the installation administrator. |
| IdP launch tile fails while Observed launch works | Unsolicited IdP-initiated SSO is unsupported; start from Observed. |
| Certificate/key mismatch on Save | Use a matching SP signing pair, not an IdP public certificate plus an unrelated key. |
| Identity/email is missing | Check persistent NameID and exact direct email/name attributes in the signed assertion. |
| Existing email is denied | Link SAML from that account's Profile instead of creating a duplicate account. |
| Old callback works once then fails | Expected replay protection; start a fresh flow for every test. |

Return to [Authentication settings](../authentication.md) for shared session and recovery behavior.
