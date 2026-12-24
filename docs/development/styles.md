# Styles

These rules govern stylesheets, drawings, tokens, cascade and motion.

- `style-owner` — Give each component or concern its own stylesheet beside its owning view; site/family-wide styles stay at that owner. Keep drawing geometry with its placing feature, drawings in site/family assets, variable SVG portions marked, and motion beside layout; share motion when several components use it. (review)
- `style-purpose` — Group CSS files by tokens, base, layout, components, states or motion. (review)
- `style-cascade` — Place style rules within cascade layers and declare precedence once. Order the direct `@import` declarations by cascade precedence. See [Build](build.md#build-manifest) for stylesheet entries. (review)
- `style-tokens` — Use owned tokens for colors, lengths, durations, timing curves, shadows and responsive values. Raw values stay in token files. [tool for hex colors; bare-numbers; review]
- `style-screen-conditions` — Keep width classes, input precision, reduced motion and forced colors in `src/shared/tokens/conditions.tokens.mjs` so every site can use the same predicates. Give each condition a `--q-*` name and use that name in CSS. Write new family pairs in range syntax with complementary bounds, for example `(width < 48rem)` and `(width >= 48rem)`. Declare a site condition once in that site's `config/conditions.mjs` and give the content reason for its threshold. Declare a named container threshold in its component's token file because it measures the room available to that component. [bare-numbers; review]
- `style-state` — Script shows state by a class or a data attribute and never writes a visible property (width, color, transform). A value that is a number by nature and changes continuously (time left, a height, a measured position) goes from script as a CSS custom property, such as `--remaining: 0.43`; the stylesheet decides how it looks. (review)
- `style-names` — Name stylesheets for their concern, classes using the glossary and custom properties using their token group. Follow [Names](names.md) for case. [names scanner checks banned words in classes and custom properties, plus history and stop words in classes. Review checks case, meaning and token ownership.]
- `style-unused-selector` — Remove selectors that match no supported built element, including script-created markup and states. (review)
- `style-dead-declarations` — Remove declarations proven to have no supported effect outside the configured checks' coverage; preserve cascade effects. (review)
