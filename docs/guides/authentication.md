# Sign-in and profile

## Sign in

![Sign-in with local and optional provider choices, using demonstration branding](../assets/screenshots/sign-in.png)

On desktop, the sign-in form is on the left and a SHMS sensor-dashboard banner is on the right. The same layout supports first-administrator setup and MFA verification. The banner presents five static illustrative sensor charts and readings, without motion or live data requests. Mobile keeps the form full-width. A larger AMTI logo sits at the far left of the form area, without an adjacent wordmark or divider. Authentication pages omit Appearance and Language controls while retaining the saved browser preferences.

Use your email and password, or an enabled Google, Microsoft or custom SSO sign-in option. If you do not have access, ask an administrator to create an account.

**Remember me** is off by default for email/password sign-in. Leave it off to use browser-session cookies, or turn it on to retain cookies across browser restarts. The choice is retained through MFA verification and token refresh. Sessions have no absolute lifetime or inactivity timeout. Access tokens still expire after 10 minutes; successful refresh rotates both tokens, and renews remembered cookie persistence for one year from that refresh. Browser limits or clearing cookies can still require signing in again. Signing out or revoking the session ends it earlier. Browser session-restore settings can restore session cookies; sign out when you need to explicitly end access.

The first administrator is created during initial setup. Signing out does not reopen setup. For a forgotten local password, contact an administrator.

## Manage your profile

![Profile with account details, password confirmation, optional MFA, and notification preferences](../assets/screenshots/profile.png)

*Example screen using demonstration data. Available actions depend on your role. Select the image to open it at full size.*

Open the account menu and choose **Profile** to update your name, change your password, manage linked sign-in methods, and review active sessions. Your email cannot be changed from this page.

To change your password, enter **Current password**, **New password**, and **Repeat new password**. The new entries must match. Eye buttons reveal or hide each field independently. Confirmation stays in the form and is not sent to the server. Changing your password requires you to sign in again. Under **Active sessions**, remove a session you no longer use. Removing the current session signs you out immediately.

## Alert pop-ups

**Profile → Notifications → Alert pop-ups** controls pop-up messages and their notification sound for new firing and recovery alerts. It is enabled by default and saves automatically.

Turning it off keeps notifications in your inbox. It does not stop alerts, other confirmation messages, or email delivery. Turning it back on shows future alert pop-ups without replaying older events.

## Google, Microsoft and company SSO

These options appear only when enabled by an administrator. To link an existing account, sign in and open **Profile → Sign-in methods**, then choose the linking action for Google, Microsoft, the custom OIDC provider or the custom SAML provider. A matching email address alone does not link accounts automatically.

New accounts created through an enabled provider can immediately view all dashboards, alerts, and notifications. Their role determines whether they can edit content or administer the installation.

Administrators can find provider setup details in the [Authentication settings guide](../settings/authentication.md).


**Profile → Notifications → Alert pop-ups** also controls the chime for new events. Use **Test sound** to check playback; a click or key press is required to unlock browser audio. See [Notifications](notifications.md#notification-sound).

## Optional authenticator MFA

Open **Profile → Security → Set up authenticator** to add verification to email/password sign-ins. Confirm your current password, scan the QR code with Google Authenticator, Microsoft Authenticator, or another TOTP app, then enter its six-digit code. If scanning is unavailable, enter the setup key manually. Authenticator codes use six separate digit fields on sign-in and in Profile dialogs; you can type or paste the full code. Choose **Use a recovery code** in management dialogs when needed. Setup expires after ten minutes and does not enable MFA until the code is confirmed.

Save the ten recovery codes when they appear. You can copy or download them; they are shown only once. Each recovery code works once instead of an authenticator code. Keep them separate from your password and authenticator device.

After entering your password at sign-in, use your authenticator code or choose **Use a recovery code**. Verification expires after five minutes. A code that has already been used cannot be reused; wait for the next authenticator code if needed. If codes keep failing, check that your device uses automatic time. Starting another password sign-in replaces the previous pending verification.

**New recovery codes** replaces every old recovery code. **Turn off MFA** removes authenticator protection from email/password sign-ins. Both require your current password and an authenticator or unused recovery code. These changes sign out other sessions while keeping your current Profile session active.

After each successful email/password sign-in, accounts without authenticator MFA receive a persistent reminder toast without a close icon. **Remind me later** dismisses it for the current sign-in; **Activate MFA** opens the setup dialog in Profile without dismissing the reminder. The reminder has no automatic timeout, does not block access, does not repeat during page reloads or token refresh, and is independent of the alert pop-up preference. Provider sign-ins continue to use provider security.

MFA is always optional and controlled by the account owner. Administrators can see **Enabled** or **Not enabled** in the Users page's **MFA** column, but cannot force or toggle another user's MFA. Google/Microsoft sign-in continues to follow its provider's security, even when local MFA is enabled. Accounts without a local password use provider security and cannot enroll local MFA until a local password exists.

If you lose the authenticator and all recovery codes, there is no automatic MFA bypass. Keep your saved codes accessible and private. An administrator resetting your password does not turn off your MFA.

## Sign-in checklist

1. Open the installation's sign-in page.
2. Enter the email and password for this installation, or choose an enabled provider.
3. Use **Remember me** only on a device you trust. Leave it off on shared devices.
4. If prompted for local MFA, enter the current six-digit authenticator code or switch to an unused recovery code.
5. After signing in, check that the account name and available resources are correct.

An incorrect password and an expired verification challenge are different issues. All signed-in accounts see the same library. If it is empty, check whether dashboards have been created in this installation.

## Set up MFA step by step

1. Open the account menu, choose **Profile**, and find **Security**.
2. Choose **Set up authenticator** and enter your current password. Use the eye button only when the screen is private.
3. Continue to the QR code. Add it to your authenticator app by scanning it, or enter the setup key manually.
4. Enter the app's current six-digit code. Leading zeros are significant; the digit fields accept a full-code paste.
5. Confirm the setup.
6. Copy or download the recovery codes and store them privately away from the authenticator device.
7. Confirm that you saved the codes. Profile should now show MFA enabled.

Cancelling before confirmation leaves MFA disabled. Do not send your QR code, setup key, password, or recovery codes to support or include them in screenshots. Setup material is a credential, even before you finish enrollment.

## Use a recovery code

At the MFA step, choose **Use a recovery code**, enter one unused code, and continue. A successful use consumes that code. Do not rely on a code you have already used. Once you regain access, consider replacing the full set under **New recovery codes** and updating your saved copy.

Replacing codes invalidates every old code, including unused ones. Turning MFA off removes local authenticator protection; it does not change Google or Microsoft account security. Keep at least one working authentication method before changing devices.

## Review active sessions

Open **Profile → Active sessions** and review the start time and browser information. **This session** identifies the browser you are currently using. Revoke sessions you no longer recognize or need. Revoking the current session immediately returns you to sign-in; changing your password ends all sessions.

A browser label is a clue, not proof of the physical device or person. If you suspect someone knows your password, change it and review active sessions. If a provider account is involved, also review security with that provider.

## Password and provider troubleshooting

| Problem | What to try |
| --- | --- |
| New password will not save | Enter the correct current password, at least 12 characters for the new one, and matching confirmation |
| Authenticator codes are rejected | Check automatic device time, use a fresh code, and restart sign-in if the challenge expired |
| Phone lost | Use an unused saved recovery code; there is no automatic MFA bypass |
| Provider button missing | Ask the administrator whether that provider is enabled |
| Provider sign-in does not link an existing account | Sign in with the existing method first, then link the provider from Profile |
| Setup page unavailable | The installation already has its first administrator; sign in or contact that administrator |

See the [Authentication settings guide](../settings/authentication.md) for provider setup, and [users and access](users-and-roles.md) for the role matrix.
