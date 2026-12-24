# Interface Words

Control labels, headings, notices and other interface words come from a product's `locales/` or from `src/shared/locales/`. Generated product records hold service names, quiz questions and game evidence. A player's name, a search query and a count come from the player, the search field and the counted records or game. Each product's data reference identifies the records its pages use.

## Find a Word

A key begins with a namespace. Use the JSON filename without its extension, with `common` for the family’s `control.mjs`. The remaining segments name the entries inside it. A numeric segment selects a list item. An entry whose key starts with an underscore is a note.

| Example Key | Where to Edit It | Use |
|---|---|---|
| `common.skip` | [Family common words](../../src/shared/locales/control.mjs) | The skip link on each product. |
| `home.questionCount` | [Balloon home words](../../src/cloudballoon/locales/home.mjs) | Singular and plural question counts of a quiz row. |

The product build looks in the product namespace first and then in the family namespace. An app can add keys to a shared namespace. The locale check rejects a product definition of a key the family already owns. Put words shared by multiple products in the family.

## Fill a Word

A word is a string or a pair of forms. In Balloon's question count of a quiz row, the singular form applies when the count is one. The plural form applies to other counts when present. A caller can select a form explicitly.

Slots such as `{n}` carry a named value. A translation can move a slot within its sentence. Keep the slot name consistent across the forms that use it.

## Use a Word on a Page

For example, to give Soup its own skip label, add the product key and value to the [panel locale](../../src/cloudsoup/locales/panel.mjs).

```json
"exampleLabel": "Skip to the reference"
```

1. Open the [Soup page template](../../src/cloudsoup/build/templates/page.mjs) and replace the skip link’s word key in both its text and its source mark.

   ```html
   <a class="skip" href="#main" data-label="panel.exampleLabel">${renderWord("panel.exampleLabel")}</a>
   ```

2. Build Soup and open its home page. Use Tab to focus the skip link and read the label.

   ```sh
   node scripts/build/build.mjs cloudsoup
   ```

## Check a Word

The source check reads templates, markup, script writes and CSS `content` without a browser. It flags literal words at those points, even if the same text happens to occur in a record. Refer to the record where a page shows its fact. Mark rendered record fields with `data-field` where the page can name the source.

The browser check opens the pseudo-locale build at every address in the public products' and System's page registries. At 360 and 1440 pixels it reads rendered text nodes, `aria-label`, `title`, `alt`, `placeholder` and computed pseudo-element content. Locale words carry visible marks. The checker matches remaining letters to full record values, known field displays such as an initial or a split name, or the address's search query. A finding names the address, state, width and element. Browser acceptance in `npm test -- change` runs this check. The source check runs in `npm run check`.

The locale check finds absent keys and conflicting definitions. The text check compares built words with their marked source. The built-markup pseudo-locale check also reads loader parts and checks separators. [Checks](../development/tests.md#the-checks)

Run these commands from the checkout root after building the site. The System sound sheet uses the built sound resources of the public sites.

```sh
npm run check -- interface-words
node tests/browser/shared/support/addresses/interface-words/run.mjs all
npm run check -- locales cloudsoup
npm run check -- texts cloudsoup
npm run check -- pseudo-locale cloudsoup
```

## About and the Foot

The [shared About and foot words](../../src/shared/locales/about.mjs) supply the labels and structure each product uses. The product supplies its own description and credits. The About dialog carries the product, sources, storage, unofficial status, licences, credits and maker.
