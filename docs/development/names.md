# Names

These rules govern the vocabulary, grammar and ownership of names.

## Grammar

Choose a name for the thing it identifies.

- `name-exact` — Name bindings, fields and files for their exact purpose; name features for their action. Use [Glossary](glossary.md) terms and the owning interface namespace. (review)
- `name-case` — Use the grammar of the binding kind. Callable bindings use camel case. Upper snake case belongs to immutable non-callable constants. [Biome for method form; names check for immutable and other uncovered binding cases]

| Kind | Grammar |
| --- | --- |
| Function or method | Verb + domain subject + qualifier (when needed) |
| Predicate | is, has or should + state |
| Event handler | on + event |
| Variable or field | Domain noun; plural for collections |
| Immutable non-callable module constant | Domain noun |
| Class or type | Domain noun |

- `name-file` — Use kebab case for authored file and folder names outside the filename tool's coverage; preserve established extensions and test suffixes. [tool for script files; names scanner for source folders; review elsewhere]
- `name-file-concept` — Each file holds one concept. Name component files for their component. Name content collections in the plural. (review)
- `name-boolean` — Start proven boolean names with is, has or should; retain binding case. (review)
- `name-verb` — Choose an owned named callable's verb by its operation and result shape. [names check for the closed dictionary; review of result shape]

## Generic verbs

This dictionary is closed; choose one meaning and result shape, not a synonym.

| Verb | Operation | Result |
| --- | --- | --- |
| apply | Apply a supplied action or value to an existing subject | Resulting subject state |
| bind | Attach handlers | Unbind function, or no value for permanent binding |
| build | Construct a value from inputs | New value |
| calculate | Derive a value from inputs | Derived value |
| check | Judge against a contract | Findings, including an empty collection if compliant |
| clear | Remove every held or stored value of a subject | No value |
| commit | Record prepared changes as a Git revision | Revision identifier |
| compare | Order two members | Negative, zero or positive number |
| count | Count members | Integer |
| find | Locate a single matching member | One member or undefined |
| focus | Move browser focus | No value |
| format | Express a value in a display or serialization form | String |
| hide | Make a supplied element or view not visible | No value |
| list | Enumerate all members of a kind | Collection |
| load | Perform asynchronous input/output for a subject | Promise of the completed input/output result |
| log | Write a failure to the site’s one logger | No value |
| measure | Read geometry from the DOM | Measurement value |
| paint | Draw supplied values into the DOM | No value |
| parse | Interpret serialized input | Structured value |
| read | Read an existing value from given inputs or a store without side effects | Existing value |
| render | Produce markup from supplied values without writing the DOM | Markup string |
| replay | Play a completed animation again | No value |
| require | Refuse an absent or invalid required value | Value or throws |
| resolve | Determine the single outcome of a rule or declared choice | Resolved value |
| run | Execute a command or a managed operation | Completed status and output, or the operation's result |
| save | Persist a subject for recovery | No value on completion |
| schedule | Register a future callback | Cancellation handle |
| scroll | Move a scroll position | No value |
| select | Choose members by criteria | Selected collection |
| show | Make a supplied element or view visible | No value |
| start | Begin a lifecycle | No value |
| stop | End a lifecycle | No value |
| take | Remove a held value and hand it over in one step | Removed value, or the subject's absence value |
| write | Transfer a supplied value to its output | No value on completion |

- Register domain action verbs in the glossary.

## Verbs by role

Choose the verbs permitted for a callable's owning role. Predicates follow their grammar.

| Role | Permitted verbs |
| --- | --- |
| Engine | apply, build, calculate, compare, count, find, format, list, parse, read, require, resolve, select, domain actions, predicates |
| Views | paint, render |
| Managers | apply, bind, build, clear, find, format, hide, list, measure, read, replay, resolve, select, show, start, stop, take; event handlers |
| Adapters | bind, build, clear, focus, list, load, parse, read, save, schedule, scroll, write |
| Build | build, calculate, check, compare, count, find, format, list, parse, read, render, require, resolve, select, write |
| Checks | build, check, count, find, parse, read, resolve |

Checks use `build` for constructed fixtures and planted pages. Runners and Git tools use `run` for execution. Git tools use `commit` for recorded revisions.

Engines use `format` for pure serialization forms and `parse` for pure interpretation of serialized values. Build modules use `count` and `calculate` for pure projections. They use `write` to send a record to a diagnostic stream or a file.

A permanent handler that is never torn down returns nothing, and no teardown function is invented.

Adapters bind page event listeners. Managers bind logical callbacks and action registrations, and supply their handlers to adapters.

A view file may export `build` for a pure factory that returns its painters and renderers and decides and binds nothing when it is created; the painters it returns use `paint` and `render`.

The JavaScript scripts for building, generating, checking, running, recording changes, releasing, sharing, taking inventories, reviewing pages and reading the repository use the whole verb dictionary. Start a named callable with a dictionary verb, a predicate with `is`, `has` or `should`, and an event handler with `on`. A callback can be inline where the receiving call makes its purpose clear. Name a reusable callback for its result or effect. A test helper follows the same grammar and names the operation or fixture it supplies. Preserve names required by the language or an external protocol.

### File and folder names

Use lower-case file names with hyphens between words and keep the project's extensions. Google's JavaScript guide permits both hyphens and underscores in lower-case names. This project uses hyphens. [Google JavaScript Style Guide](https://google.github.io/styleguide/jsguide.html#file-name)

Name a command file for its command. Name a library file with one exported function for that function, including its verb, in file-name case. A file with several related exports takes its subject noun. Airbnb's guide ties the filename to the default export. This project applies the principle to its main named export. [Airbnb JavaScript Style Guide](https://github.com/airbnb/javascript#naming--filename-matches-export) A build domain module (a reader, a registry shard, a template set) may take the stable subject noun of what it holds; a library file with one exported function still takes that function's name. Rename a file when its name misleads, not to match an export count.

Keep one concept per file and group files by feature or subject. Angular's guide gives both conventions. [Angular Coding Style Guide](https://angular.dev/style-guide#organize-your-project-by-feature-areas)

## Vocabulary

These anchors govern owned names across the repository.

- `name-registered` — Compose names only from registered verbs, glossary nouns, generic qualifiers and allowed short forms. (review)
- `name-banned` — Refuse the banned synonyms in the glossary's Not column for the concepts they replace. [names scanner]
- `name-role` — Use only the verbs listed for the owning role. (census and review)
- `name-vocabulary` — Register a concept shared by two sites once in the family vocabulary; a site vocabulary holds only its own words. (review)
- `name-locale-key` — One locale key serves one concept in one context with one slot contract. Text that reads the same in English but warns at a different threshold, or fills different slots, keeps its own key. A key kept only for a page mark is named as an alias beside the mark that needs it. (review)
- `name-export-file` — Match a library's sole exported function in file-name case. Start a file with several exports with its subject noun. Keep each registered command at its declared path with a usage line. [callable names check for scripts and the shared page-build library]
- `name-export-concept` — One concept has one exported name, and one exported name identifies one concept, across the repository. (review)
- `name-word` — Use full words. Accept new terms only through a vocabulary decision. [names check for single-letter, symbol and documented clipped forms in owned bindings; review of other words]

Public tool entry names and published record fields retain their contract.

### Generic qualifiers

Use a qualifier only to distinguish the subject's declared condition.

- Position: first, last, next, previous, current.
- Membership: all, selected, available, active, required.
- Bounds: minimum, maximum (or their allowed short forms).
- Direction: from, to, before, after, by, for, with, without.

### Allowed short forms

These short forms are authorized; other technical initialisms use their accepted dictionary spellings in their own domains.

| Form | Meaning |
| --- | --- |
| consts | constants folder |
| id | identifier |
| i | loop index |
| j | loop index |
| max | maximum |
| min | minimum |
| url | Uniform Resource Locator |
| x | horizontal coordinate |
| y | vertical coordinate |

- Config is a full word.
- The executable settings-unit list linked in [Code](code.md#site-settings) also supplies allowed short forms in identifiers. Use its exact unit spelling in camel case and upper snake case. Both checks read the same executable unit list.
- Preserve foreign contract names, required extensions, fixed paths, generated file spellings, schema and content IDs (fragments and stored positions use them), licensed fonts and reproduced fixture trees.
- Keep the required spelling of environment keys, browser member names, document keys and record fields at their protocol boundary. Script-owned bindings still follow the binding's own case. [Biome]

## Clipped forms

Use the full word or the exact noun for the subject. These forms occur as clipped words in owned JavaScript names. A foreign member or field keeps its protocol spelling at its boundary.

| Form | Full word |
| --- | --- |
| app | application |
| args | arguments |
| ats | thresholds |
| attrs | attributes |
| ch | character |
| cls | class |
| dx | horizontal displacement |
| dy | vertical displacement |
| el | element |
| enum | enumeration |
| hex | hexadecimal |
| href | link address |
| info | information |
| li | list item |
| meta | metadata |
| metas | metadata |
| mid | middle |
| params | parameters |
| ref | reference |
| sec | section or second |
| sid | subgroup ID |
| src | source |
| stats | metadata or statistics |
| sub | subgroup |
| subs | subgroups |
| sync | synchronize |
| vars | variables |
