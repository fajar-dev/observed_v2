# Configure Microsoft sign-in

Use the fixed **Microsoft** entry for one Microsoft Entra tenant. You need Admin access in Observed and permission to register/configure an application in that tenant. Complete [installation preparation](../authentication.md#prepare-the-installation) first.

![Microsoft configuration showing Tenant ID, Client ID, saved-secret input and scopes](../../assets/screenshots/authentication-microsoft.png)

*Observed configuration with demonstration UUIDs. These are examples, not identifiers for a real tenant or application; no client secret is shown.*

## 1. Register the tenant application

In the Microsoft Entra admin center, select the intended directory, open **Entra ID → App registrations → New registration**, and register an application for that single tenant. Record its **Application (client) ID** and the directory's **Directory (tenant) ID**. Use Microsoft's [registration instructions](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app) for the current console.

Configure the redirect with the **Web** platform and the callback displayed below Microsoft in Observed, such as `https://monitoring.example.com/api/auth/sso/microsoft/callback`. The code exchange is server-side; do not choose SPA merely because Observed has a browser interface. Microsoft describes platform/redirect registration in [Add a redirect URI](https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-redirect-uri).

For the credential method currently supported by this Observed entry, create a client secret and copy its **Value**, not its secret ID. Record its expiry privately so rotation can be arranged. Follow Microsoft's [application credential instructions](https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-credentials#add-a-client-secret). This entry does not expose certificate-based client authentication or workload federation as alternatives.

## 2. Map provider values to Observed

| Microsoft value | Observed field | Avoid confusing it with |
| --- | --- | --- |
| Directory (tenant) ID | Tenant ID | Tenant display name, primary domain, `common` or `organizations` |
| Application (client) ID | Client ID | Application Object ID or enterprise application Object ID |
| Client secret Value | Client secret | Secret ID, certificate thumbprint or a user password |
| Web redirect URI | Callback line copied from Settings | A SPA redirect, root URL or sign-in page |

The **Tenant ID** is a specific UUID. The built-in Microsoft configuration is not multi-tenant and does not use the generic `common`/`organizations` endpoints.

## 3. Complete the Microsoft form

Open **Settings → Authentication**, then select **Microsoft**.

| Field/control | Required value or decision |
| --- | --- |
| Enabled | Off permits saving an incomplete draft; on activates the entry after required settings are provided |
| Allow new Viewer accounts | Off for pre-linked application accounts; on if eligible tenant identities may create new Viewers |
| Tenant ID | The selected directory's tenant UUID |
| Client ID | The application/client UUID from the same registration |
| Client secret | The matching secret Value; blank retains an already-saved secret |
| Scopes | Keep `openid profile email` for the normal sign-in flow |
| Save provider | Store the form; this is not a live Microsoft connectivity/sign-in test |
| Cancel | Discard this draft |

No public URL, name, provider type or arbitrary issuer is entered here. The callback comes from `APP_URL`, and the application derives the Microsoft issuer from Tenant ID.

## 4. Check identity claims and access policy

Observed requires a stable subject and a valid email in the returned identity token, and checks that the token's tenant matches the configured tenant. A username-like claim is not automatically used instead of the expected email claim. If the tenant does not emit a usable `email`, have its administrator review the application's token/claim configuration and the test identity. Do not solve an identity mismatch by copying another user's email into a local account.

Provider roles/groups are not imported as Observed roles. **Allow new Viewer accounts** controls local account creation; Microsoft tenant membership and any application assignment/access policy remain separate provider-side controls. A user can satisfy one layer and still be denied by the other.

Microsoft-side MFA and access policies are enforced by Microsoft. The optional local authenticator challenge is for password sign-in, not a second automatic prompt after Microsoft SSO.

## 5. Activate and verify

1. Confirm tenant, client, secret and registered Web callback agree.
2. Choose the local account-creation policy, enable Microsoft and save.
3. For an existing application account, use its working sign-in method and **Profile → Sign-in methods → Link Microsoft** first.
4. Open a separate browser session, choose **Continue with Microsoft**, and select the intended tenant account.
5. Confirm return to the correct Observed account, with the expected local role.
6. Check that Microsoft is linked in Profile. Retain the working password Admin session until verification succeeds.

A matching email does not silently bind an existing account. With registration enabled, an eligible identity can create only a Viewer. With registration disabled, an unknown/unlinked identity is denied.

## 6. Rotate credentials and change tenants

For a secret-only rotation, keep the tenant and client unchanged, enter the replacement secret Value, save, test a fresh flow and then retire the old credential according to your tenant's process. The input stays blank when reopened; that is not evidence that the secret was lost.

Changing Tenant ID or Client ID selects a different identity namespace. Arrange explicit relinking and a local access path before making that change. Changing a secret for the same tenant/client preserves the identity namespace. Disabling Microsoft prevents new starts/linking, but does not revoke existing application sessions automatically.

## Troubleshooting Microsoft

| Symptom | Check |
| --- | --- |
| Tenant ID rejected during Save | Enter a tenant UUID, not `common`, `organizations`, a domain or directory name. |
| Provider reports a redirect/reply-address error | Compare the exact callback with the Web platform registration. |
| Client authentication fails | Use the secret Value, check expiry, and verify that client and secret are from the same registration. |
| Microsoft login succeeds but Observed fails | Review tenant match, valid email claim, client registration and linking/registration policy. |
| User is denied before returning to Observed | Review tenant application assignment and Microsoft-side access policies with its administrator. |
| Existing local account is not recognized | Link Microsoft explicitly from Profile after signing in with the existing method. |
| Another tenant must be supported | This entry supports one specific tenant; do not replace Tenant ID without a relinking plan. |
| Sign-out followed by SSO returns immediately | The Microsoft browser session may still exist; Observed sign-out does not promise provider-wide logout. |

Return to [Authentication settings](../authentication.md) for shared recovery and session controls.
