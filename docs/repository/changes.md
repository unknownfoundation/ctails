# Change Journal

Record a visible change in a JSON journal outside the repository. The journal pairs each entry with the browser frames needed to review it.

## Add an Entry

The add command checks the screen against the page registry and captures the needed PNGs before writing the entry.

```sh
JOURNAL_DIR=$(mktemp -d)
npm run journal:add -- "$JOURNAL_DIR/changes.json" --site=cloudsoup --screen=cloudsoup/index.html \
  --what="Open the service finder" --kind=added --is="The finder opens below the masthead" \
  --why="Readers can search from the home page"
```

Use the product's folder name for `--site`. Join the registered page path and state for `--screen`. The entry reason names the field or decision that makes the change necessary. For a change or removal, use the fields for that kind. [Commands](commands.md#review-and-measurement)

| Kind | Registry | Required Context | Frames |
|---|---|---|---|
| `added` | Current | Use `--is` to describe the visible change. | After |
| `changed` | Current | Set `--before` to a built revision or folder. Use `--was` and `--is` for the two appearances. | Before and after |
| `removed` | Reference | Set `--before` and `--removal`. Use `--was` to describe the removed screen. Only the reference build supplies a frame. Omit `--root`. | Before |

The command refuses to overwrite an existing frame. The command captures each side at `360 px` and `1440 px`. It keeps the PNGs beside the journal in its frames folder.

## Entry Fields

Each row identifies the screen and why its appearance changes. The command assigns the next unused number for that product, as in `cloudsoup-001`.

| Field | Meaning |
|---|---|
| `id` | Unique product and sequence number. |
| `site` | Product folder name. |
| `screen` | Registered page and state address. |
| `what` | One sentence naming the visible change. |
| `kind` | Added, removed or changed. |
| `was`, `is` | What the two frames show. An added entry has a null `was`. A removed entry has a null `is`. |
| `why` | Reason for the change. |
| `removal` | Approved removal number for a removed entry. Other entries store null. |
| `frames` | Relative paths to the before and after PNGs the entry uses. |

## Open the Journal

The page command validates the entry and frame paths. Give the rendered journal a folder under `reports/changes/`. It writes an index and copies the frames beside it. Open the index and filter by site or scan the entries by kind.

```sh
npm run journal:page -- <journal> reports/changes/<review> --allowed=<removals-file>
```

Supply `--allowed` when the journal contains a removal. The removal file is a Markdown table. It accepts `all`, a short product name, its full name or its folder name, regardless of case.

```text
| <number> | <what goes> | <site> |
```

A missing approval number, absent list entry or entry for another product receives a red mark, and the page command exits with `1`. The change journal unit tests exercise rows, removal approvals and the rendered index. [Unit Tests](testing.md#unit-tests)

The journal page generator embeds `scripts/changes/journal-page.js` in its review page.
