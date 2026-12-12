# Alert Hooks

Alert Hooks are reusable delivery configurations. Each hook has a name, one delivery type, and its own recipient list. Administrators manage hooks under **Settings → Alert Hooks**. Editors select existing hooks when editing alert rules; Viewers read monitoring resources. Hook options expose only a name, type, ID, and recipient count to signed-in users; credentials and destination lists remain administrator-only.

![Alert Hooks configuration](../assets/screenshots/alert-hooks.png)

*Demonstration data only. Select the image to view it at full size.*

## Browse records

Use **All Hooks**, **Email** or **Telegram** beside the search field to filter delivery types. Filtering runs on the server and returns to the first page; it combines with search. **List view** and **Grid view** show the same current page, destinations and actions. Switching views does not test connections or send notifications.

## Email hook

1. Choose **Add alert hook**, enter a recognizable name, and select **Email**.
2. Add up to 50 unique **Email recipients**. Press Enter, paste a comma-separated list, or leave the field to add an address. Addresses are trimmed, normalized to lowercase, and checked for duplicates.
3. Enter the SMTP host, port, encryption, and sender address supplied by your provider. Port `587` commonly uses STARTTLS; port `465` commonly uses TLS. Use the provider's actual requirements.
4. Enter a username and password if authentication is required. Leave the username blank only for a relay that does not require authentication.
5. Save. Choose **Test connection** to check connectivity and authentication without sending email.

Passwords are stored encrypted and are never returned to the browser. Leaving the password blank while editing keeps the saved password. Clearing the username removes authentication credentials. Each recipient receives a separate message; other email addresses are not disclosed.

SMTP verification does not prove sender authorization, final inbox delivery, or acceptance of every destination. Spam filtering and downstream delivery remain outside Observed.

## Telegram hook

![Telegram hook with multiple destination chats](../assets/screenshots/telegram-hook.png)

*Illustrative destinations; the bot token is not shown.*

1. Create a bot using Telegram's **BotFather** and obtain its bot token.
2. Choose **Add alert hook → Telegram**, name the hook, and enter the **Bot token**.
3. Add up to 50 unique **Chat IDs**. Use numeric IDs as text, including a negative group/channel ID, or a public `@channel_username`.
4. For a private conversation, start a chat with the bot. For a group or channel, add the bot and give it permission to post. A chat ID is a destination identifier, not the bot's username.
5. Save, then choose **Test connection**. Observed calls the Telegram Bot API's `getMe` and `getChat` methods to check the token and destination access. It does not send a message. Posting permissions and downstream delivery can still fail when an alert is sent.

The token is stored encrypted, omitted from API responses, and preserved when left blank during edits. Requests use the fixed HTTPS Telegram Bot API origin, bounded timeouts, plain-text messages, and sanitized errors. Telegram receives the alert details sent to each selected destination. See the official [Telegram Bot API](https://core.telegram.org/bots/api#getme) and [sendMessage contract](https://core.telegram.org/bots/api#sendmessage).

Hook type cannot be changed after creation. Create a new hook when switching between Email and Telegram.

## Select delivery on a rule

The alert editor's **Notifications → Delivery method** offers:

| Method | Required selection |
| --- | --- |
| In-app only | No external hook |
| Email | One Email hook |
| Telegram | One Telegram hook |
| Email + Telegram | One Email hook and one Telegram hook |

All signed-in users receive in-app firing/recovery events automatically. External recipients do not need an Observed account. Recipient lists live exclusively in hooks; rules select delivery methods and hook IDs. Creating a hook does not enable it on existing rules. An administrator must add recipients before an incomplete migrated hook can be selected.

## Delivery, retries, and changes

Successful deliveries are tracked independently for each hook and destination. One failed address or chat does not prevent delivery to other destinations or the in-app event. Failed deliveries are retried on later evaluations while the corresponding firing/recovery state still applies. Repeated Firing evaluations do not resend messages to successful destinations. Recovery is sent only to destinations that received firing.

Changing a hook's recipients affects every rule using that hook. New destinations can receive firing on the next qualifying evaluation; removed destinations stop receiving messages. Changing credentials does not resend successful messages. Selecting a different hook creates a different delivery route. Disabled rules and active mute periods suppress delivery. Query errors and No data for threshold rules do not trigger recovery. **Preview condition** never sends notifications; **Evaluate now** can send real notifications.

Delivery errors appear in evaluation history without changing the evaluated condition. Delivery is not exactly-once: a process interruption after external acceptance but before persistence can cause a repeated message. Telegram rate limits and transient transport failures are retried on subsequent rule evaluations rather than in an unbounded immediate loop.

A hook referenced by a rule cannot be deleted. Select another hook or **In-app only**, save all affected rules, then remove it.

## Migration from SMTP accounts

The current database baseline creates Alert Hooks directly. Each rule stores hook references rather than recipient lists. Connections and credentials must be configured before external delivery is selected.

## Email presentation

Email messages retain the Observed layout and AMTI logo, condition/source/value/time details, a plain-text alternative, and an individual recipient footer. Telegram sends the plain-text alert details without HTML or email-only recipient formatting. Notifications describe configured sensor conditions, not an independent structural safety assessment.
