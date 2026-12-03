# Daily file logging and collection

Observed can write structured daily application logs for a file collector such as Promtail. File logging is **disabled by default**. It does not send logs to Loki itself or install a collector.

## Enable logging

Set the following environment values and restart the Bun process:

```dotenv
OBSERVE_LOG_ENABLED=true
OBSERVE_LOG_DIR=./logs
OBSERVE_LOG_LEVEL=info
OBSERVE_LOG_RETENTION_DAYS=30
OBSERVE_TIMEZONE=Asia/Jakarta
```

With the option unset or `false`, the application does not create log files, create the configured directory, register request logging hooks, or scan/delete old logs. Terminal output remains separate from these optional daily files.

| Variable | Default | Purpose |
| --- | --- | --- |
| `OBSERVE_LOG_ENABLED` | `false` | Only the exact value `true` enables daily files |
| `OBSERVE_LOG_DIR` | `./logs` resolved from the process working directory | Directory used for daily files |
| `OBSERVE_LOG_LEVEL` | `info` | Minimum severity: debug, info, warn, or error |
| `OBSERVE_LOG_RETENTION_DAYS` | `30` | Keep this many calendar days, including today; `0` disables automatic deletion |

The daily filename follows `OBSERVE_TIMEZONE`, defaulting to UTC. Every record's timestamp is an absolute UTC ISO timestamp. For example, at midnight in Asia/Jakarta the writer switches files even though the UTC date has not changed.

## File format and coverage

Files are appended as `observed-YYYY-MM-DD.log`. Each line is an independent JSON object; newlines inside text are JSON-escaped. Restarting on the same day appends to the same file instead of replacing it.

```json
{"timestamp":"2026-11-29T10:00:00.000Z","level":"info","service":"observed","event":"http.request.completed","pid":123,"instance":"observed-app","data":{"requestId":"a-generated-request-id","method":"GET","route":"/api/observe/dashboards/:id","status":200,"durationMs":12.5,"userId":"an-account-id","role":"viewer"}}
```

The precise route template depends on the runtime matcher. Unknown routes are grouped rather than recording arbitrary incoming URLs.

The application records:

- Startup, scheduler startup, graceful shutdown, and unexpected Nitro runtime errors.
- Completed HTTP requests handled by the application: request ID, method, route template, status, duration, and authenticated account ID/role when available. HTTP 4xx uses warn; HTTP 5xx uses error. Successful requests use info.
- Request start events at debug level. Long-running streams receive their completion record when they close; enable debug to see request starts immediately.
- Data-source query outcomes: source ID, duration, returned row count/truncation, and sanitized failure information.
- Database connection/operation failures without SQL or bind parameters.
- Alert evaluations and state changes, including the evaluated value and threshold, delivery-failure flag, and recipient count. Recipient addresses are not logged. Failed individual scheduled evaluations are recorded as well.

`X-Request-ID` is returned on responses while logging is enabled so operators can correlate a request with its log entries. Resource mutations and authentication endpoints are visible through request method, route, and status. This is operational logging, not a separate user-facing audit journal or an export of every database record.

## Privacy and failure behavior

Request/response bodies, query strings, authorization/cookie headers, query text, SQL parameters, passwords, MFA/recovery material, and connection credentials are not collected. Error records contain type, safe error code, and stack frames; raw error messages and causes are deliberately omitted because upstream messages can contain credentials or query text. Nested sensitive metadata keys are redacted as an additional safeguard.

Logs still contain operational information, account/resource IDs, and alert values. Keep them private. Directories and new files are created with requested modes 0750 and 0640, subject to the process umask. The collector needs read access. The application must retain write access. Files are not exposed through an HTTP route, and symlink log-file destinations are rejected.

Writes run through a bounded queue and do not block requests on disk I/O. A graceful shutdown drains pending entries. On queue pressure or disk/permission failure, records can be dropped; the next successful record reports a dropped-record count. Disk failures are reported to stderr with a safe error code and retried after a backoff. Abrupt termination, disk loss, and forced shutdown can lose queued entries. Monitor storage and stderr; this is not a lossless compliance ledger.

Retention runs when a daily file is opened. It removes only older regular files matching Observed's daily naming convention; unrelated files and symlinks are left alone. Choose a retention window longer than the collector's expected outage, or use `0` when another system manages archival. Do not externally truncate active files. Use a separate log directory per application process.

## Promtail example

Point an existing collector at the mounted files. Replace the Loki address and use your own authentication settings where required:

```yaml
server:
  http_listen_port: 9080
  grpc_listen_port: 0

positions:
  filename: /var/lib/promtail/positions.yaml

clients:
  - url: http://loki:3100/loki/api/v1/push

scrape_configs:
  - job_name: observed
    static_configs:
      - targets: [localhost]
        labels:
          job: observed
          __path__: /var/log/observed/observed-*.log
    pipeline_stages:
      - json:
          expressions:
            timestamp: timestamp
            level: level
            service: service
            event: event
      - timestamp:
          source: timestamp
          format: RFC3339Nano
      - labels:
          level:
          service:
          event:
```

Keep the original JSON line as the message. Do not turn request IDs, account IDs, values, or URLs into Loki stream labels; use structured fields when querying. Persist `/var/lib/promtail` and grant the collector read access to the log files.

Promtail reached end of life on March 2, 2026; this example supports existing installations. For new collector deployments, use a supported agent such as Grafana Alloy with equivalent file/JSON parsing. See [Grafana's Promtail documentation](https://grafana.com/docs/loki/latest/send-data/promtail/) for its status and migration guidance. No collector is bundled or enabled automatically.

## Verify and troubleshoot

Enable logging, make a normal API request, then inspect the configured directory with an account that has read permission. Each nonempty line should parse as JSON. Check the returned `X-Request-ID`, locate its completion record, and confirm that your collector uses the UTC `timestamp` field rather than the file-modification time.

If no file appears, check the exact enable flag, process restart, resolved directory, minimum level, write permissions, and stderr. With level warn/error, a successful request alone does not create a record. Ensure the Bun process can write to the configured directory. Missing older events can indicate retention, nonpersistent collector positions, queue pressure, or a forced process stop.
