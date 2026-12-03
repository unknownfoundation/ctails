# Family Contract

The four products share a navigation bar, a foot and controls. Each keeps its own theme, page layout and drawings. The System sheets show the shared pieces in the product themes. [System States](../system/states.md)

## Common Page Frame

The skip link comes first. The family bar follows it, names CTales and keeps its place during entrances. The four product links share the current tab. The maker's link opens a new tab. Each product uses the same bar logo and wordmark across the sites and has its own colour when current.

The maker's text link appears in the bar when there is room and in the foot. The sound switch sits at the far end of the bar. The foot opens the product's centred About dialog for sources, storage, licences and credits. The same reading is in the document when scripts are off. [Design System](ui-design-system.html#page-frame)

## Common Signals

A service appears by its short name and its [icon or letter tile](icons.md). Cloud Balloon shows no mark for the kind of a question; the kind stays in the data, where Cloud Forest’s cards name it in words.

Answers link to their supporting card and the relevant AWS page. Forest gives each seat a name and an animal. Balloon shows an animal in the basket. [Drawing and Motion](manner.md#animals)

## Shared Controls and Windows

Adopt the family spacing and type roles, button, and sheet before styling controls or windows in a product. Use the reading sheet for About and the confirmation sheet for a committing action. The quiet Close of a reading sheet sits at the inner right edge of its footer. A committing action belongs in the window’s action row. Use the shared dimming roles for an open window, a waiting seat and a completed answer. [Design System](ui-design-system.html#styles-and-tokens), [Dialogs and Notices](ui-design-system.html#windows)

A text button uses the family button face with at least 8 CSS pixels of block padding and 16 of inline padding on each side. The family owns the default and compact settings. Action rows wrap when the compact setting still leaves too little room. The padding check names the icon-only controls that keep their square targets.

## Evidence

The numbered list at the foot of a Soup card gives its AWS evidence and a separate row gives the pricing destination when available. The card title and Cost heading carry no source marks. Visible link text gives the reader a name for the destination. AWS links lead to the page itself, so two references to sections of the same page share one destination within a fact’s source links. A retirement entry keeps its documentation, announcement, migration and lifecycle-list evidence where the record supplies them. [Source Links](ui-design-system.html#source-links)

The follow-up search gives the reader a follow-up question assembled from the text on the page. It sits beside Soup's Rules, Parts, Choosing and Cost sub-headings, at the end of the final correct answer's link row in Balloon, at the end of a judged answer's link row in Forest, and last among each Sunset entry's links. Evidence rules count only citations. The search opens in a new tab when the reader follows the link. [Follow-Up Search](ui-design-system.html#follow-up-search)

## Page Rules

Pages load fonts, scripts and artwork from the site. They set no cookies and run no analytics. Quiz and game records stay in the browser. The sites are unofficial and carry that notice on every page. They use AWS marks as service labels, use English and omit prices. Services closed to new customers, ending or shut down stay out of quiz and game choices.

Local records supply service facts, dates and counts. Locale keys supply the interface words. Every action works from the keyboard. A label or shape accompanies state colour. All readers see the same motion. [Interface Words](locales.md), [Design System](ui-design-system.html#accessibility)

## Page Metadata

Product home pages have an original summary for search and sharing. Meta tags omit AWS, Amazon and service names. Visible titles and page text identify the services they cover. [AWS Site Terms](https://aws.amazon.com/terms/)

The family template adds metadata to every page that requests no indexing, following, archiving or snippets by default and permits indexing and following for named crawlers, with assembly writing the same crawl allowlist and a default block in `robots.txt`. Below a domain’s root only the page metadata applies, since crawlers look for `robots.txt` at the domain root.

## Shared Files

The family holds assets, styles and browser behaviour used by more than one product, as well as its own drawings. The app manifest selects these files in build order. [Build Manifest](../repository/build.md#build-manifest)

| Place in `src/family/` | Holds |
|---|---|
| `assets/animals/` | Medallion portraits and whole animals for scenes. [Drawing and Motion](manner.md#animals) |
| `assets/fonts/` | Local faces, licences and the font stylesheet. |
| `assets/icons/` | Bundled service artwork. [Service Icons](icons.md) |
| `assets/logos/` | Product logos and their smaller bar forms. |
| `components/` | Shared component styles and templates. [Design System](ui-design-system.html) |
| `config/` | The shared [press sound settings](ui-design-system.html#press-sound) and the [AWS icon inventory](../../src/family/config/aws-icon-files.json). |
| `features/` | Keyboard, focus, clock, dialog and sound behaviour and the part loader. |
| `storage-keys.json` | Browser keys, formats and storage owners. [Browser Storage](keeping.md) |
| `lib/` | Random draws, offered sizes and page addresses shared by pages and tests. [Browser Data](data.md) |
| `locales/` | Shared namespaces for [interface words](locales.md). |
| `tokens/` | The space, type, radius and motion scale, palettes and component values. |
