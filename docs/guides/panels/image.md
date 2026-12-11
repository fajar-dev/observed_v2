# Image panels

Display a photo, drawing or structural reference without live sensor markers. Use a sensor-map panel when the picture needs numeric sensor bindings and thresholds.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Image panels: example result](../../assets/screenshots/panels/image-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Image** and select a direct image URL or upload.
2. Add useful alternative text describing the structure or drawing.
3. Choose Fit inside panel to keep the full image, or Fill panel when cropping is acceptable.
4. Set the card/title appearance and resize it for the image’s aspect ratio.
5. Apply/save and verify that viewers can still load a linked image.

![Image panels: editor controls](../../assets/screenshots/panels/image-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Supported uploads | PNG, JPEG, WebP or GIF, up to 512 KB. Content/signature validation applies. |
| Linked image | HTTP/HTTPS, up to 2,048 characters, without URL credentials. The viewer’s browser must reach it. |
| Fit / fill | Contain keeps the entire image; fill may crop edges. Choose deliberately for engineering plans. |
| Alternative text | Describes the image when unavailable or read with assistive technology. |
| Persistence | Uploads travel in dashboard JSON; several embedded assets still share the total request/import size limits. |
| No thresholds | The image itself is static content. Sensor-map markers are the live threshold-capable alternative. |

## Worked example

Display a general bridge elevation as reference. If operators must see live strain or temperature status at locations on that drawing, create an Image-plan sensor map and bind individual markers instead.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Image does not load | Check URL, viewer network access, browser policy or upload validation. |
| A plan is cropped | Use Fit inside panel rather than Fill panel. |
| Import is too large | Prefer reachable image URLs or smaller assets when many images share a dashboard. |
| Need threshold colors | Use a sensor map; a plain image does not evaluate data. |

## Before saving

Choose Apply panel, then Save dashboard. Verify viewer access to linked images, useful alternative text, the chosen fit/crop behavior, desktop/mobile bounds and contrast. Image panels do not query sensors or evaluate thresholds.
