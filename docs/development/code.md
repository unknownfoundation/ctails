# Code

These rules govern code files, functions, values and errors.

## File

Keep the code's reason and order visible.

- `file-header` — Open a code file with its enduring reason; comments explain why, not implementation. (review)
- `file-mentions` — Keep machine paths, working folders, dates, plans, implementation history and names of automated authors out of authored code comments. [scanner]
- `file-order` — After the header and imports, put fixed non-callable constants, mutable module state, public then private callable bindings and terminal effects (entries only). Preserve initialization and execution order, including side-effectful initializers and manifests; resolve export-list aliases to declarations, not the export list. [scanner for imports and constants; review for the full order]
- `file-decomposition` — Give decomposed parts distinct responsibilities; split stylesheets by concern. Do not split solely to satisfy a metric. (review)

## Functions

These rules govern callable responsibilities and control flow.

- `function-responsibility` — Give a function one concern and only needed inputs; keep coherent work together rather than splitting solely for metrics. (review)
- `function-input-mutation` — Do not mutate input objects. (review)
- `function-nested` — Move avoidable named nested functions to module scope; retain functions that capture necessary local state. (review)
- `function-declaration` — Move inner-block function declarations outside the configured checks' reach to a valid owner, preserving required behavior. (review)
- `function-switch-refusal` — Throw an error for an unknown switch variant in the default branch. [tool for the default branch; review for the refusal]
- `function-exception` — Preserve special function forms needed by render/reporter/method/generator/initialization/foreign contracts; scope and prove why conversion changes the contract. (review)

## Values

These rules govern values and settings.

- `value-number-rule` — Distinguish legitimate structural or mathematical literals from numeric rules; preserve the latter's named ownership. (review)
- `value-domain` — Give policy values, protocol identifiers, durations and visual values one constant, setting, token or registry; ordinary strings and self-explanatory structural values stay local. A value styles read is a token, which scripts may also read; a value only logic reads is a setting of the domain that reads it. (review)
- `value-home` — Keep constants at their sole consumer; shared ones belong in the constants folder at the narrowest common sharing level (see [Source and proof tree](structure.md#source-and-proof-tree)). (review)
- `value-settings` — Use frozen constants in domain settings modules (.mjs), site/family config only across domains, external-tool config at root; page config holds output names and CSS layer. JSON is for generated records or externally consumed formats, not code settings. Describe a settings shape once and check it where its owning entry starts work; explain values with code comments. (review)
- `value-variant` — Express a mode, game or site variant as settings read by shared logic, never as a branch on its name. (review)
- `value-injection` — Pass settings to an engine as parameters; a manager imports its domain's settings module. (review)
- `value-default` — Settings hold every value; logic adds no hidden default, and a missing setting fails at load. (review)
- `value-derived` — Store source values and compute derived ones. (review)
- `value-shape` — Keep settings flat, named in the domain's words and grouped by what changes together. (review)
- `value-mode` — Express a build mode as one page setting read at its owning boundary, not as checks spread through logic. (review)

## Errors

These rules govern failure propagation.

- `error-boundary` — Propagate or handle failures at the owning boundary, preserving visible outcome and reason. (review)
- `error-message` — Make each error message identify the failed obligation or condition. (review)
- `error-promise-handle` — Review asynchronous results outside the configured checks' reach: completion and failure have an owner, including when returning to a handler; a void call needs rejection handling. (review)
