# Cloud Soup

Cloud Soup is a reference for choosing among AWS services. Its white paper pages group services by area and give each service a card that explains when to choose it, its parts, its rules and what affects its cost.

## Read the Reference

The site opens to the Storage overview. Choose an area in the navigation or search by service name. An area opens as a grouped overview, a shelf of brief cards or an empty shelf, according to its records.

The overview gives each group its own tile. The desktop sidebar and the phone’s Areas drawer list services beneath the current area, each in its group’s colour. The card names its group under the service title.

A service card opens with its definition and When to use, followed by the kinds it covers. Choosing shows neighbour buttons and comparison tables with plain-text row names. Facts uses the same reading scale as the neighbouring sections. The numbered AWS sources list at the foot gives each documentation address and a separate row for pricing where the record supplies it. Search the web appears at the end of the sections under each kind. The footer links to Terms.


Cards use two reading columns when the content area is wide enough and one column on narrower screens. Each comparison takes the full section width. Narrow comparisons stack each value with its label. A comparison that scrolls sideways has a scrollbar below the rows and can take keyboard focus.

## Review a Page

The [page registry](../../src/cloudsoup/page-registry.mjs) gives the addresses for area pages, cards, systems and Terms, and the [address parameters](../../src/cloudsoup/parameters.mjs) give the fragments and review parameters. The [keyboard map](../../src/cloudsoup/config/keyboard.mjs) gives the actions available on those pages. The Design System gives every colour, face, size and gap with its token, and the rules a frame is judged by.

A comparison needs a [reference build or design](../development/tests.md#browser-runs).

## Maintain the Reference

The records under [`data/cloudsoup/`](../../data/cloudsoup/) hold the areas and cards. The [site settings](../../src/cloudsoup/config/site.mjs) own the opening area and the card navigation settings. [Assets](assets.md) identifies the drawings and the pages that use them.

Edit Soup’s interface labels in its locale namespaces. The [interface words reference](../family/locales.md) explains the shared and product namespaces.

| File or Folder | What to Open It For |
|---|---|
| [App locales](../../src/cloudsoup/locales/) | Edit reference labels, search messages and credits. |
| [Page registry](../../src/cloudsoup/page-registry.mjs) | Set the home and leading review states and name each area's page and state registry under `build/registries/`. |
| `src/cloudsoup/build/config.mjs` | Set the resources included in the product build. |

The area, card and search readers feed page components at build time. Browser features handle search and page controls. The [Development Structure](../development/structure.md) explain their placement and build outputs. See [Build](../development/build.md) for the product’s build and output.
