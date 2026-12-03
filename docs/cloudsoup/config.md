# Cloud Soup Configuration

Cloud Soup’s site settings select the opening area and determine which panels a card shows in its navigation. Edit the [site settings](../../src/apps/cloudsoup/config/site.json) to change those choices.

## Page Settings

The opening area must exist in the area index. Each listed panel has an address suffix and a heading label.

| Key | Effect |
|---|---|
| `area` | Selects the grouped overview at the site address. |
| `kinds` | Orders the card’s panels and the navigation links for the panels it contains. |
| `panelId` | Gives the panel’s heading and navigation link the same suffix in the fragment. |
| `panelLabel` | Selects the shared label for the navigation tab and its heading. |
| `namesWithFigures` | Allows digits in the listed names when the build checks locale text. |
| `rules` and `cost` | List the section order for Rules and Cost in the card settings. The build takes section rows and their order from the local card records. |

A panel fragment takes the service ID followed by the panel suffix, as in `#<service>--<panelId>`. [Data](data.md) identifies the card records. See the [weight check](../repository/testing.md#the-checks) for the first-load and search-part limits.
