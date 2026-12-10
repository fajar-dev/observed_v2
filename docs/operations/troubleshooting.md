# Troubleshooting

| Symptom | Checks and action |
| --- | --- |
| `Set a 32-byte base64 OBSERVE_SECRET_KEY` | Use `openssl rand -base64 32`, not an ordinary 32-character string. Confirm the runtime loads its environment. Preserve the existing key when credentials already exist. |
| Health 503 / database operation failed | Check database URL, network, role/password, schema privileges, connection capacity, and PostgreSQL logs. Health triggers readiness/schema initialization. |
| Unexpected setup screen/state | Confirm the intended database is configured. Setup completion is durable; restart/logout is not a reset. |
| HTTP 403 from a script | Check the account role. Origins are unrestricted; a proxy origin mismatch no longer produces an application 403. |
| Add panel, Duplicate, or Add row fails on an HTTP domain | Update to the build using the shared UUID generator. Older builds called `crypto.randomUUID`, which is unavailable on non-localhost HTTP origins. Rebuild/restart the deployed version and reload the browser. Use the production-runtime browser test against an isolated local server to exercise this scenario. |
| Sign-in required after access changes | Password/role changes may revoke sessions intentionally. |
| Missing Google/Microsoft button | The enabled flag must be exactly `true`; restart and verify provider credentials/callbacks. |
| OAuth rejected despite matching email | No automatic email linking exists. Connect the provider from Profile while locally signed in. Check tenant and email claims. |
| Credentials fail after restore | Use the encryption key matching the backup. Replacing the key is not a credential migration. |
| InfluxDB timeout | Test from the local Bun process, not only the browser/host. Check URL, firewall, token, server, time range, and aggregation. InfluxDB timeout defaults to 30 seconds and is configurable through the query capacity settings. |
| Dashboard `No data` | Check time/timestamps, bucket, measurement, fields/tags, source mapping, variables, and query language. Use Check panel data and the inspector. |
| Imported dashboard differs | Read warnings. Some Grafana plugins/transformations are unsupported; adjust queries and appearance manually. |
| Clipped chart/legend/table | Increase panel height/width, shorten labels, reposition legends, reduce series, and check local scrolling. Reproduce bugs with sanitized fixtures. |
| Truncated or oversized data | The browser uses exact protobuf streaming; a missing completion frame or late error fails the query instead of displaying a successful prefix. Check proxy buffering/timeouts and the upstream engine. The normal overview path enforces private server snapshot quotas; raw compatibility separately has a 256 MiB browser encoded-input budget. The 120-second streaming upstream deadline also fails clearly without rewriting the query. JSON/internal clients retain configured row/byte caps; alert evaluation rejects partial readings. Narrow the range or explicitly edit aggregation when appropriate. |
| Dashboard save conflict 409 | A newer revision exists. Preserve a separate draft if needed, reload, and merge changes. |
| Source/Alert Hook cannot be deleted | Remove dashboard/alert references first. |
| Alert not firing | Check enabled state, numeric field, threshold units, reducer, pending period, interval, query, and server time. |
| Alert evaluation stops | Check the running server, database readiness, due state, and in-progress evaluation/locks. Scheduling is always active. |
| No recovery | Recovery requires a previously notified firing episode followed by normal. no_data/error/pending is not recovery. Mute suppresses delivery. |
| Empty inbox | No firing/recovery transition has been recorded yet. All signed-in users share the same notification history. |
| No alert toast but inbox updates | Check Profile → Notifications → Alert pop-ups. Disabling it suppresses alert pop-ups only. |
| Old toasts replay | Check cursor/reconnect/session state; initial history should be silent. Keep bigint sequences as strings. |
| Email failure | Test the SMTP connection; check host/port/encryption, authentication, sender restrictions, recipient addresses, spam filtering, egress, enabled/mute, and deliveryError. The connection test sends no email. |
| Automatic refresh pauses during editing | Panel timers pause during editing or when the tab is hidden; Off also disables refresh. Alert scheduling is separate. |

## Investigation order

Start with health/session, then account roles, source connectivity, raw query output, inspector results, and visualization mapping. For alerts, distinguish evaluation success from email delivery. Record reproduction steps and sanitized logs; never attach `.env`, cookies, tokens, or production database dumps to an issue.

See [testing](../development/testing.md) and [backup/recovery](backup-and-recovery.md).

A schema mismatch requires checking the installation requirements and database target. This rewritten baseline requires a fresh database; it does not repair historical development schemas. Preserve backups and use a separate empty database instead of deleting setup markers or modifying an active installation.
