<!-- Written by scripts/generate/docs.mjs from pages.json, tests/presses/cloudsoup.json, tests/motion/cloudsoup.json, tests/presses/cloudsoup.sweep.json, src/apps/cloudsoup/data/; not edited by hand. -->

# Cases

Use this guide to find the pages included in the frame comparison and the controls or scenes exercised against a reference. [Testing](../repository/testing.md#browser-and-file-runners)

## Frames

The default run compares all 31 states of the 13 pages in `tests/frames/cloudsoup.sample.json` at the runner's default widths. Use `--all` for all 199 registered states.

## Presses

The sweep opens each selected page at its plain address. It presses each control on a fresh load and records the destinations of leaving links. The sound option also compares the Web Audio calls for each press.

- `cloudsoup/index.html`
- `cloudsoup/storage/index.html`
- `cloudsoup/business-applications/index.html`
- `cloudsoup/developer-tools/index.html`
- `cloudsoup/terms/index.html`
- `cloudsoup/storage/amazon-s3/index.html`
- `cloudsoup/databases/amazon-dynamodb/index.html`

Named scenes exercise chains of actions in the registered order.

| Scene | Opens At | Steps |
|---|---|---|
| M4 Tab reaches a service directly from the open area | `cloudsoup/storage/index.html?drawer=open` | Focus the current area. Move to the first service in Storage. Check that the service link has focus. |
| L6 the service comparison shows its current row and keeps names as text | `cloudsoup/storage/amazon-efs/index.html#amazon-efs--file-system-comparison` | Check the current row’s square and the plain-text service names. |
| Business applications trailing group and column count | `cloudsoup/business-applications/index.html` | Check the column count and the trailing square’s position and gap at 3 columns. |
| Storage trailing group and column count | `cloudsoup/storage/index.html` | Check the column count and the trailing square’s position and gap at 2 columns. |
| S3 storage classes fit the desktop frame | `cloudsoup/storage/amazon-s3/index.html#amazon-s3--storage-classes` | Measure the widest S3 types table at the desktop width. |
| the longest pricing address fits its numbered row | `cloudsoup/migration/aws-transform-mgn/index.html#aws-transform-mgn--cost` | Measure the numbered pricing row with larger text on a phone. |
| a typical-system link keeps its full target | `cloudsoup/compute/aws-lambda/index.html` | Measure the system link target with larger text on a phone. |

## Motion

The motion comparison captures the 14 [registered states](states.md) that animate on arrival.
