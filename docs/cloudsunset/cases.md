<!-- Written by scripts/generate/docs.mjs from page-registry.mjs, tests/e2e/presses/cloudsunset.json, tests/e2e/motion/cloudsunset.json; not edited by hand. -->

# Cases

Use this guide to find the pages included in the frame comparison and the controls or scenes exercised against a reference. [Testing](../development/tests.md#browser-and-file-runners)

## Frames

The frame comparison opens all 24 [registered states](states.md) at its default widths and captures the first viewports.

## Presses

The sweep opens each selected page at its plain address. It presses each control on a fresh load and records the destinations of leaving links. The sound option also compares the Web Audio calls for each press.

- `cloudsunset/index.html`

The date-dial scene uses a month in the form `<year>-<month>`. The press registry holds its exact address.

Named scenes exercise chains of actions in the registered order.

| Scene | Opens At | Steps |
|---|---|---|
| the day moved away, then brought back to the day of the check | `cloudsunset/index.html?at=<year>-<month>` | Press Back. |
| Enter at the start, then Tab to the skip link | `cloudsunset/index.html` | Press Enter. Press Tab to reach the skip link. |
| close About opened by address | `cloudsunset/index.html?dialog=about` | Tab to Close. Press Enter to close About. |
| move the date with a period tile | `cloudsunset/index.html` | Press the first period tile. |
| open the entry with several links | `cloudsunset/index.html#qldb` | Search for Snowball. Open AWS Snowball Edge to see its links. |

## Motion

The motion comparison captures the 3 [registered states](states.md) that animate on arrival.

These scenes start motion through an action and capture the indicated moments.

| Scene | Opens At | Steps | Held At (ms) |
|---|---|---|---|
| the heron pecks and comes to rest | `cloudsunset/index.html?peck` | — | 600, 1800, 3000, 5000 |
| press the resting heron | `cloudsunset/index.html` | Wait for the heron to come to rest. Press the heron. | 600, 5000 |
