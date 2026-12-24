# Cloud Sunset

Cloud Sunset is a register of service and feature retirements, version deadlines and renames on AWS. Each entry carries the AWS source and gives an end date or a replacement when the record supplies one.

## Read the Register

The opening day is the day recorded with the register. Move the date dial to see the register as of another day. The sun moves along the dial, and the periods, deadlines and “Next to go” follow the selected day. “Checked day” returns to the opening day and keeps one place whichever day is shown.

Search filters by name, including both names of a rename. Open an entry for its note and source. An address fragment opens the matching entry, scrolls it into view and puts its group’s name and a way back to the list at the top of its card.

## Review the Date Dial

The [address parameters](../../src/cloudsunset/parameters.mjs) give the month and day parameter forms, and the [page registry](../../src/cloudsunset/page-registry.mjs) gives the entry addresses. Open an earlier day to see which deadlines are still ahead of it. Select a day further along the dial to see which entries move to “Ended by”. The page registry holds the exact dates for those checks.

The [keyboard map](../../src/cloudsunset/config/keyboard.mjs) lists dial and register actions. The Design System shows the dial, search and entry states. A comparison needs a [reference build or design](../development/tests.md#browser-runs).

## Maintain the Register

The records under [`data/cloudsunset/`](../../data/cloudsunset/) hold the entries with their notes, icons and source links. The [settings](../../src/cloudsunset/config/) cover the dial window, the steps of urgency and entry artwork. [Assets](assets.md) lists the app’s drawings and artwork credits.

Edit Sunset’s interface labels in its locale namespaces. The [interface words reference](../family/locales.md) explains the shared and product namespaces.

| File or Folder | What to Open It For |
|---|---|
| [App locales](../../src/cloudsunset/locales/) | Edit register headings, dial labels and messages. |
| [Page registry](../../src/cloudsunset/page-registry.mjs) | Set the review addresses and their expected states. |
| `src/cloudsunset/build/config.mjs` | Set the resources included in the product build. |

The build places the register in the page and the browser handles the dial, search and entry controls. The [Development Structure](../development/structure.md) explain the app’s source layout. See [Build](../development/build.md) for its output.
