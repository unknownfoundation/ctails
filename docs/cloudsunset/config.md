# Cloud Sunset Configuration

Cloud Sunset’s [site settings](../../src/apps/cloudsunset/config/site.json) set the date dial’s window, the timing of its visual states and the number of cards shown in “Next to go”.

## Register and Dial Settings

The register’s check day supplies the window’s starting reference. Dated entries, the period tiles and their plates take their position and their step of urgency from the day selected on the dial.

| Key | Effect |
|---|---|
| `windowMonths` | Sets how many months the dial reaches back from the register’s check day. |
| `nearDays` | Sets the inclusive upper limit for the nearest future step. The selected day and earlier dates take the settled step. |
| `midDays` | Sets the inclusive upper limit for the middle step after the near band. Dates beyond the middle band take the far step. |
| `nextToGoCount` | Caps “Next to go”, which starts with the soonest end after the selected day. |
| `nightShare` | Sets the fraction of dated entries still ahead below which the sky darkens. With none ahead the sky is fully dark. |
| `productId` | Names the output folder and the product marker the page uses to select its About text. |
| `namesWithFigures` | Allows digits in the listed names when the build checks locale text. |

The register index’s check day sets the default opening day. For a visual review, use the day parameter in [States](states.md) to read the same register at a different day. The dial window stays anchored to the check day. See the [weight check](../repository/testing.md#the-checks) for the first-load limit.

See [Entry Rows](ui-design-system.html#entries) for the register’s spacing and open cards.

## Artwork and Rename Addresses

The register rows hold the icons the page renders. The register index holds the aliases the browser resolves.

| File | What It Describes |
|---|---|
| `entry-icon-files.json` | The package SVG file for each named fallback artwork reference. |
| `entry-icons.json` | Fallback artwork assignments by entry ID and artwork for rename rows. |
| `rename-anchors.json` | The alias for the SageMaker rename. |

[Data](data.md) identifies the fields the build uses for icons and rename aliases.
