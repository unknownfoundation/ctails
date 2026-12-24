# Code

These rules govern code files, functions, values and errors.

## File

Keep the code's reason and order visible.

- `file-header` — Open code files with an enduring reason. Give the reason in one line in scripts. Keep comments to reasons the code cannot express. (review)
- `file-mentions` — Keep machine paths, working folders, dates, plans, checklist labels, review and finding identifiers, campaign block and step identifiers, implementation history and names of automated authors out of authored code comments. Script comments also omit links and repository paths. Keep comment prose independent of time, including the location of source that has moved. Usage synopses retain their actual command arguments. [mentions scanner; review for prose]
- `file-order` — After the header and imports, put fixed non-callable constants, mutable module state, public then private callable bindings and terminal effects (entries only). Preserve initialization and execution order, including side-effectful initializers and manifests; resolve export-list aliases to declarations, not the export list. [scanner for imports and constants; review for the full order]
- `file-subject` — Keep at least two files in a script folder. Give a lone file the name of its concept in the parent folder. [scanner]
- `function-one-home` — Named reusable functions and methods with matching bodies and the same resolved inputs belong in one shared module. Compare parameters by position and ignore comments and formatting. Different captured values give the definitions different inputs. Inline callbacks, empty fixture callbacks and foreign protocol stubs keep their call-site form. [scanner]
- `function-spacing` — In a function body, put one blank line between a run of declarations and a run of executable statements. In any block, put one blank line before a return that follows another statement. A comment attached to the following statement moves with its group. The blank-lines check accepts `--fix`. [scanner and fix]
- `file-decomposition` — Give decomposed parts distinct responsibilities; split stylesheets by concern. Do not split solely to satisfy a metric. (review)

## Functions

These rules govern callable responsibilities and control flow.

- `function-responsibility` — Give a function one concern and only needed inputs; keep coherent work together rather than splitting solely for metrics. (review)
- `function-input-mutation` — Do not mutate input objects. (review)
- `function-nested` — Move avoidable named nested functions to module scope; retain functions that capture necessary local state. (review)
- `function-declaration` — Move inner-block function declarations outside the configured checks' reach to a valid owner, preserving required behavior. (review)
- `function-switch-refusal` — Throw an error for an unknown switch variant in the default branch. [tool for the default branch; review for the refusal]
- `function-exception` — Preserve special function forms needed by render/reporter/method/generator/initialization/foreign contracts; scope and prove why conversion changes the contract. (review)
- `function-size` — Keep an authored script function within 134 lines and a cognitive complexity of 20. Name distinct steps where a function exceeds a limit. A suite registration callback may use a reasoned per-line exception. Each individual test case still has the function limit. [Biome]
- `function-arguments` — Group related inputs as a named options object when a callable needs more than four positional inputs. Preserve the argument protocol of supplied callbacks. [Biome]
- `function-flow` — Use a loop for ordered side effects and an array operation for the result it names, such as a match, a membership test or a mapping. Remove dead branches, redundant conversions and unneeded control flow. Keep asynchronous work awaited at the caller that needs its result. [Biome]

## Values

These rules govern values and settings.

- `value-number-rule` — Distinguish legitimate structural or mathematical literals from numeric rules; preserve the latter's named ownership. (review)
- `value-domain` — Give policy values, protocol identifiers, durations and visual values one constant, setting, token or registry; ordinary strings and self-explanatory structural values stay local. A value styles read is a token, which scripts may also read; a value only logic reads is a setting of the domain that reads it. (review)
- `value-address` — Each site's page registry names its companion parameter registry, which owns query parameter names, the example pages, accepted values, readers and writers. The page bundle reads those registered names. Build-time address readers, writers and review addresses use registered names. Preserve published parameter spellings. External search and source URLs keep their own contracts. [params and pages checks]
- `value-home` — Name meaningful literals at their sole consumer. Put shared constants at their narrowest common home. Keep a file-format marker with the format it identifies. Values whose meaning is clear in the expression and fixture values may stay literal. [magic check for numeric literals; review for ownership]
- `value-settings` — Keep a tool's settings in JavaScript modules in its domain's configuration folder. When more than one tool needs a setting, give it one home in shared tool configuration. Page config holds output names and the CSS layer. JSON serves generated records and externally required formats. [script settings and magic checks]
- `value-variant` — Discover products and the features their own files declare. Put product identifiers for operational settings and laws in tool config and validate product values against discovery. Static imports and exports name the source modules they connect. Tests and check plants may name their fixture inputs. [script settings check; review for other source]
- `value-injection` — A command entry reads and validates settings, then supplies the parts each library needs as parameters. A test supplies its fixture settings. A site manager imports its domain's settings and passes inputs to its engine. [script settings check; review for site managers]
- `value-default` — Settings hold every value; logic adds no hidden default, and a missing setting fails at load. (review)
- `value-derived` — Store source values and compute derived ones. (review)
- `value-shape` — Keep settings flat, named in the domain's words and grouped by what changes together. (review)
- `value-mode` — Express a build mode as one page setting read at its owning boundary, not as checks spread through logic. (review)
- `value-regex` — Keep reusable regular expressions at module scope. Give a stateful consumer a fresh instance when necessary. A script test case may keep an expected pattern beside its assertion. [Biome]
- `value-order` — Give a sort an explicit comparator. Preserve the ordering of serialized records and command reports across locales. [Biome]
- `value-conversion` — Convert values explicitly with the constructor for the destination type. Use the predicate or lookup that states the operation directly. [Biome]
- `value-secrets` — Keep credentials out of tool source. Document a public value flagged as a secret at that value's line so other values in the same file are still checked. [Biome]

## Site settings

- `setting-home` — These rules govern values held in a site's config folder, a feature's config folder or the shared config folder in source.
- `setting-reason` — Give every tuned number or list of numbers a reason in a comment beside the value. A time, length, share, count, angle, pitch or level set by judgment says why that value is chosen, what it must agree with, what it prevents or what a reader or player would see change. One comment above a group serves the group when one reason covers its values. [bare numbers check for the presence of comments; review for the reasons]
- `setting-identity` — Maps of icon files, storage key names, keyboard keys, page paths, words and other closed lists carry one header comment saying what the table is for. [bare numbers check]
- `setting-unit` — End a quantity's key with its unit, unless its schema states the unit or its parent key names one unit for all its children. The closed list is `Ms`, `Px`, `Rem`, `Em`, `Share`, `Count`, `Deg`, `Seconds`, `Minutes`, `Days`, `Months`, `Hz`, `Db`, `Ratio`, `SvgUnits`, `Tenths`, `Points`, `Index`. A pure ratio or level from 0 to 1 uses `Share`. A schema states a unit with the checked `unit` annotation, using the same spellings. Constants use the corresponding upper-case word or words, separated by underscores. [bare numbers check]
- `setting-rename` — Rename a settings key together with every reader, schema, fixture and test key. Preserve browser storage keys, URL parameters and exported data fields as published names. (review)

`Tenths` measures tenths of a second, `SvgUnits` measures drawing coordinates in the view box, `Ratio` names a multiplier that can exceed one, and `Index` names a position in an ordered collection.

## Errors

These rules govern failure propagation.

- `error-boundary` — Propagate or handle failures at the owning boundary, preserving visible outcome and reason. (review)
- `error-catch` — A tool catch rethrows, counts a problem or returns a named failure to its caller. [script settings check]
- `error-message` — Make each error message identify the failed obligation or condition. (review)
- `error-output` — A command writes its report through the shared output module. Ordinary lines use standard output and command errors use standard error. Libraries return their findings and report lines to the command. [Biome and review]
- `error-promise-handle` — Review asynchronous results outside the configured checks' reach: completion and failure have an owner, including when returning to a handler; a void call needs rejection handling. (review)
