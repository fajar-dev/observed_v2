/** Email clients need inline styles; the product logo is the only external asset. */
const theme = {
  font: 'Inter, Arial, Helvetica, sans-serif',
  headingFont: 'Manrope, Inter, Arial, Helvetica, sans-serif',
  text: '#171717',
  muted: '#737373',
  border: '#d6d6d6',
  surface: '#ffffff',
  spacing: {
    sm: 8,
    md: 16,
    lg: 24
  },
  cardMaxWidth: 640,
  metricsMaxWidth: 360,
  size: {
    label: 12,
    body: 14,
    heading: 20,
    metric: 22
  },
  status: {
    Firing: {
      text: '#AC0006',
      background: '#FCF0F0',
      border: '#FBD8D9'
    },
    Recovered: {
      text: '#09683F',
      background: '#F2FAF6',
      border: '#DEFAF0'
    }
  }
} as const

export interface AlertEmailView {
  brand: string
  logoUrl: string
  recipient?: string
  status: keyof typeof theme.status
  title: string
  description: string
  valueLabel?: string
  conditionLabel?: string
  value: string
  threshold: string
  source: string
  eventTime: string
  severity?: string
  summary?: string
  example: boolean
}

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;')
const wrap = 'overflow-wrap:anywhere;word-break:break-word;'
const text = `font-family:${theme.font};font-size:${theme.size.body}px;line-height:22px;color:${theme.text};`
const label = `font-family:${theme.font};font-size:${theme.size.label}px;line-height:18px;color:${theme.muted};font-weight:400;`

function metric(labelText: string, value: string) {
  return `<p style="margin:0 0 ${theme.spacing.sm}px;${label}">${escapeHtml(labelText)}</p>
    <p style="margin:0;font-family:${theme.headingFont};font-size:${theme.size.metric}px;line-height:30px;font-weight:600;color:${theme.text};${wrap}">${escapeHtml(value)}</p>`
}

/** One shared layout for firing, recovery, and clearly labelled example emails. */
export function renderAlertEmail(view: AlertEmailView): string {
  const status = theme.status[view.status]
  const metadata = [
    ['Data source', view.source],
    ['Event time', view.eventTime],
    ...(view.severity ? [['Severity', view.severity]] : [])
  ]
  const rows = metadata
    .map(
      ([name, value]) => `<tr>
    <th scope="row" width="104" style="padding:4px ${theme.spacing.md}px 4px 0;vertical-align:top;text-align:left;${text}color:${theme.muted};font-weight:400;">${escapeHtml(name!)}</th>
    <td style="padding:4px 0;vertical-align:top;${text}${wrap}">${escapeHtml(value!)}</td>
  </tr>`
    )
    .join('\n')
  const delivery = view.recipient
    ? `Sent to ${view.recipient} by ${view.brand}.`
    : `Sent by ${view.brand}.`
  const preheader = `${view.example ? 'Example · ' : ''}${view.status}: ${view.title}. ${view.valueLabel ?? 'Current value'}: ${view.value}. ${view.conditionLabel ?? 'Threshold'}: ${view.threshold}.`

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${escapeHtml(view.status + ' · ' + view.brand)}</title>
</head>
<body style="margin:0;padding:0;background:${theme.surface};${text}">
  <div aria-hidden="true" style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:${theme.surface};">
    <tr><td align="center" style="padding:${theme.spacing.lg}px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" data-email-section="frame" style="width:100%;max-width:${theme.cardMaxWidth}px;table-layout:fixed;border:1px solid ${theme.border};border-radius:8px;border-spacing:0;background:${theme.surface};">
        <tr><td style="padding:${theme.spacing.md}px ${theme.spacing.lg}px;border-bottom:1px solid ${theme.border};">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
            <tr>
              <td style="vertical-align:middle;${text}"><img src="${escapeHtml(view.logoUrl)}" alt="AMTI" width="120" height="49" style="display:block;width:120px;max-width:100%;height:auto;border:0;"></td>
              <td align="right" style="${text}"><span style="display:inline-block;padding:3px ${theme.spacing.sm}px;border:1px solid ${status.border};border-radius:6px;background:${status.background};color:${status.text};font-size:${theme.size.label}px;line-height:18px;font-weight:600;">${view.status}</span></td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:${theme.spacing.lg}px;">
          <h1 style="margin:0 0 ${theme.spacing.sm}px;font-family:${theme.headingFont};font-size:${theme.size.heading}px;line-height:28px;font-weight:600;color:${theme.text};${wrap}">${escapeHtml(view.title)}</h1>
          <p style="margin:0 0 ${theme.spacing.lg}px;${text}color:${theme.muted};">${escapeHtml(view.description)}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" data-email-section="metrics" style="width:100%;max-width:${theme.metricsMaxWidth}px;table-layout:fixed;border-collapse:collapse;">
            <tr>
              <td width="50%" style="vertical-align:top;padding:0 ${theme.spacing.sm}px ${theme.spacing.lg}px 0;">${metric(view.valueLabel ?? 'Current value', view.value)}</td>
              <td width="50%" style="vertical-align:top;padding:0 0 ${theme.spacing.lg}px ${theme.spacing.sm}px;">${metric(view.conditionLabel ?? 'Threshold', view.threshold)}</td>
            </tr>
          </table>
          <table width="100%" cellpadding="0" cellspacing="0" aria-label="Alert details" style="table-layout:fixed;border-collapse:collapse;">${rows}</table>
          ${
            view.summary
              ? `<div data-email-section="summary" style="padding-top:${theme.spacing.lg}px;">
            <h2 style="margin:0 0 ${theme.spacing.sm}px;${text}font-weight:600;">Summary</h2>
            <p style="margin:0;${text}${wrap}">${escapeHtml(view.summary).replace(/\r\n|\r|\n/g, '<br>')}</p>
          </div>`
              : ''
          }
        </td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" data-email-section="footer" style="width:100%;max-width:${theme.cardMaxWidth}px;table-layout:fixed;border-collapse:collapse;">
        <tr><td align="center" style="padding:${theme.spacing.md}px ${theme.spacing.sm}px 0;${label}${wrap}">
          <p style="margin:0;">${escapeHtml(delivery)}</p>
          <p style="margin:${theme.spacing.sm}px 0 0;">This is an automated SHMS monitoring notification. Please do not reply to this email.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}
