# Configure Google sign-in

Connect the fixed **Google** entry to a Google web client. You need Admin access in Observed and permission to administer the relevant Google project. First complete the [shared preparation and account-policy steps](../authentication.md).

![Google configuration in the Observed Authentication editor](../../assets/screenshots/authentication-google.png)

*Observed form with a demonstration client ID. The saved secret stays blank; the screenshot contains no Google client secret. Google administration screens are described below and linked to their official instructions.*

## 1. Obtain the callback

1. Set the installation's public `APP_URL` and restart if it changed.
2. Open **Settings → Authentication**.
3. Copy the callback below **Google**. For the example installation it is `https://monitoring.example.com/api/auth/sso/google/callback`.
4. Keep the page available while registering the client.

The callback is not the application's root URL, `/sign-in`, or an older `/auth/oauth/` path. Copy the value shown by the running installation.

## 2. Prepare the Google project

Select the intended project. Under **Google Auth platform**, configure **Branding**, **Audience** and **Data Access** for the intended users. Supply the project's required app/support details. If the app is restricted to testing, include the accounts that will test it; confirm the audience before exposing sign-in. Google's console and publication requirements can change: follow its [consent configuration guide](https://developers.google.com/workspace/guides/configure-oauth-consent).

Create a client from **Clients**, choose **Web application**, and register the exact callback as an authorized redirect URI. Obtain the client ID and secret through Google's client workflow and keep the secret in private storage. This is a server-side web client, even though the Observed interface runs in a browser. See [Google's web-server credential instructions](https://developers.google.com/identity/protocols/oauth2/web-server#create-authorization-credentials).

For Observed sign-in, keep the identity scopes `openid profile email`. Dashboard access does not require granting Google Drive or other unrelated API access.

## 3. Complete the Observed form

Select **Google** or **Actions → Edit**.

| Field/control | Enter or choose | Explanation |
| --- | --- | --- |
| Enabled | Keep off during an incomplete draft; turn on for the activation test | Controls availability on sign-in and Profile |
| Allow new Viewer accounts | Usually off for accounts that will be linked first | On permits eligible unknown identities to create Viewer accounts; it does not give Admin access |
| Client ID | The Google web client's ID | A demonstration shape is `example-client.apps.googleusercontent.com`; use your own complete value |
| Client secret | The secret for that exact client | Required for first activation; leave blank on later edits to retain the saved secret |
| Scopes | `openid profile email` | Space-separated identity scopes; keep `openid` |
| Save provider | Save the intended configuration | Does not contact Google to complete a sign-in |
| Cancel | Close without applying edits | Clears the unsaved credential input |

No issuer, tenant, claim-mapping or token-authentication selector is shown for this fixed Google entry. Its issuer and normal identity claim handling are supplied by the application. Use **OIDC** for a different company issuer rather than attempting to repurpose Google.

## 4. Activate and verify

1. Confirm Client ID and secret belong to the same web client as the registered callback.
2. Choose the new-account policy, turn **Enabled** on and select **Save provider**.
3. Reopen the form: the secret input is blank by design. Saved-credential help confirms that a secret is stored.
4. If testing an existing account, sign in with its current method, then use **Profile → Sign-in methods → Link Google**. Do not expect the same email to link automatically.
5. In a separate browser session, open Observed and choose **Continue with Google**.
6. Complete Google's account selection/consent and verify that you return to the intended application account.
7. Check the account's role; an automatically created account must be Viewer. Keep the original password session until this succeeds.

Google must supply a stable subject and a valid email, with its email-verification claim true. The application verifies the signed ID token, issuer, audience, PKCE, nonce and browser-bound one-time state. Completing Google's screen alone does not prove the application accepted the identity.

## 5. Replace a secret or disable sign-in

To rotate a credential for the same client, obtain a replacement using Google's supported workflow, enter it in **Client secret**, save and test a fresh sign-in. Then retire the previous credential when the provider's workflow allows. Reopening the form never reveals the previous value. Do not press the eye button to look for a saved secret: it only reveals text entered into the current draft.

Changing **Client ID** selects a different identity namespace. Plan explicit account relinking before changing clients; this is different from rotating a secret for the same client. Turning **Enabled** off blocks new Google sign-ins/linking, while existing application sessions continue until normal sign-out/revocation.

## Troubleshooting Google

| Symptom | Check |
| --- | --- |
| `redirect_uri_mismatch` at Google | Compare the registered URI with the exact Google callback in Settings. Check HTTP/HTTPS, hostname, port and trailing slash. |
| Google denies the test account | Check the application's audience, test-user configuration and applicable Google organization policies. |
| Consent asks for unrelated data | Review scopes in Observed and the Google project; the normal sign-in scope set is `openid profile email`. |
| Google returns but Observed rejects sign-in | Check the saved client/secret, fresh browser flow, verified email and existing-account linking policy. |
| A known local email is refused | Use the existing local sign-in method, link Google from Profile, then retry. |
| A newly created Google user cannot enter | Confirm Allow new Viewer accounts is enabled and that the email is not already owned by another application account. |
| A rotated secret appears not to work | Start a fresh sign-in; do not reuse a callback started before the configuration was saved. |
| Application cannot reach Google | Have the installation administrator check outbound discovery/token/key access, DNS, TLS trust and system time. |

Return to the [Authentication overview](../authentication.md) for shared session behavior and recovery steps.
