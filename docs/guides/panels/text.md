# Text panels

Provide monitoring instructions, context, contact procedures or a concise operating checklist. Text panels do not query sensors or evaluate numeric thresholds.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Text panels: example result](../../assets/screenshots/panels/text-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Text** and give the panel a useful title.
2. Enter plain-text content with line breaks for readability.
3. Choose Small, Normal or Large text and left/center/right alignment.
4. Set the card/background appearance to match the dashboard.
5. Resize the panel, verify mobile wrapping, then apply and save.

![Text panels: editor controls](../../assets/screenshots/panels/text-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Content | Plain text with preserved line breaks. Do not rely on HTML/Markdown execution. |
| Text size / alignment | Control readability and placement; enlarge the panel rather than using very small text. |
| Card styling | Shared background, spacing, title and contrast controls remain available. |
| No data controls | There is no source query, numeric unit, reducer, palette or threshold setting. |

## Worked example

Use a short shift-handover checklist: verify sensors, review active alerts and follow the approved escalation procedure. Avoid copying credentials or private connection URLs into shared dashboard content.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Markdown appears literally | Text is plain content; use line breaks and concise wording. |
| Content is cut off | Increase panel size and check mobile layout. |
| No threshold controls | A text panel has no numeric readings. Use a metric, chart or sensor map. |
| Hard to read | Review foreground/background contrast and text size. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen it to verify content, line breaks, contrast, mobile wrapping and size. Text panels do not query sensors or evaluate thresholds.
