# Styles

These rules govern stylesheets, drawings, tokens, cascade and motion.

- `style-owner` — Give each component or concern its own stylesheet beside its owning view; site/family-wide styles stay at that owner. Keep drawing geometry with its placing feature, drawings in site/family assets, variable SVG portions marked, and motion beside layout; share motion when several components use it. (review)
- `style-purpose` — Group CSS files by tokens, base, layout, components, states or motion. (review)
- `style-cascade` — Place style rules within cascade layers; declare precedence once; use one CSS entry per delivered stylesheet (the main entry is the site's app stylesheet) and its direct `@import` graph in cascade order, no second manifest list. See [Source and proof tree](structure.md#source-and-proof-tree). (review)
- `style-tokens` — Use owned tokens for colors, lengths, durations, timing curves, shadows and responsive values; raw values stay in token files. A CSS/script media query belongs in the token registry, resolved by the build in CSS. [tool for hex colors; scanner outside media queries; review]
- `style-names` — Name stylesheets for their concern, classes using the glossary and custom properties using their token group. Follow [Names](names.md) for case. [names scanner for classes and custom properties; review for meaning]
- `style-unused-selector` — Remove selectors that match no supported built element, including script-created markup and states. (review)
- `style-dead-declarations` — Remove declarations proven to have no supported effect outside the configured checks' coverage; preserve cascade effects. (review)
