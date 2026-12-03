# System

System has two sheets for contributors. The design sheet shows which parts each product uses, examples of shared components, and each product’s palette and measured contrast. The sound sheet measures and plays the products’ own sounds and the shared press sound.

## Open the Sheets

Build the four products before System. The sheets use the quiz and game builds’ stylesheets and sound resources along with the family’s press sound. See [Build](../repository/build.md) for the sheets’ output.

| Address | Use |
|---|---|
| <code>src/apps/system/dist/system/index.html</code> | Compare components in each product and inspect its palette and contrast. |
| <code>src/apps/system/dist/system/sounds.html</code> | Play a sound by name and read its measured level and duration. The shared sound switch controls playback. |

## Check a Style or a Sound

[States](states.md) gives fragments for parts, product sets and sound groups. [Keyboard](keyboard.md) lists the native controls available on the sheets. Use [Cases](cases.md) to select browser coverage and [Testing](../repository/testing.md#browser-runs) to choose a comparison reference.

The style audit reads the products’ built stylesheets and compares their values with the family scale. It reports each product’s uses and off-scale values. The Markdown output gives the details. Select one product to inspect its results, totals mode to read only the count line, or colour mode to see the colours and their tokens. [System Style Audit](../repository/testing.md#system-style-audit)

## Maintain the Sheets

[Data](data.md) owns the examples, component inventory and sound descriptions. [Configuration](config.md) owns sound measurement and drawing settings. [Assets](assets.md) gives the sheets’ individual drawings and their use.

Edit sheet labels in the app’s locale namespaces. The [interface words reference](../family/locales.md) explains shared labels and slots for measured figures.

| File or Folder | What to Open It For |
|---|---|
| [App locales](../../src/apps/system/locales/) | Edit sheet labels and descriptions. |
| [Page registry](../../src/apps/system/pages.json) | Set fragments and review states for the two sheets. |
| [Build manifest](../../src/apps/system/build.json) | Set the resources included in the sheets’ build. |

The build assembles the sheets from sample records, family styles and product resources. The browser measures and plays sound. The [repository conventions](../repository/conventions.md) explain where the sheets’ readers, components and browser features live.
