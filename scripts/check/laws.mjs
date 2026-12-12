// Held builds are checked for prices, choice sources, local resources and declared CSS sizes for selected controls.
// The laws check: what a built page holds, each as the build wrote it, for each held site in
// dist/<site>/ (its pages, stylesheets, scripts and drawings). No price in a site's words. Every choice a page
// shows is a choice of the data. No page loads anything from another host. Standalone controls keep the
// family's 44px target. Links inside running text keep the surrounding line height (WCAG 2.5.8, Inline).
// Soup’s built markup checks hold the area menu, card source placement and comparison tables.
// laws/targets.mjs checks the reviewed stylesheet declarations; rendered hit boxes need a browser.
//
// What counts, and the marks the page carries (this check never marks a text; the judgement holds the exact rules in
// laws/judge.mjs):
//   price   the text of a block (inline elements joined) that is a word of the site or lies in no mark (a `data-field`
//           text comes from a local record), and an aria-label, title, alt, placeholder or
//           aria-description, holds a currency symbol beside a figure, a figure beside a currency code, or a figure
//           beside "dollars", "euros" or "cents"; a `hidden` subtree is read like any other
//   choice  an element `data-choice-from="<product>/<file>#<path>"` names a choice in the local record (`choices[...]`,
//           `wrong_choices[...]` or `answer` at the end of its path); inside `data-choices-from="<reference of its
//           question or card>"` it names a choice of that one, every button, li and label there carries the mark (itself
//           or above it), and such an element shows at least one
//   host    `src`, `srcset`, `imagesrcset`, `poster`, `data`, `action`, `formaction`, `ping`, a `base` href, a `link` that
//           declares nothing (an alternate style sheet loads), a drawing's `use`, `image` or `script` href, a `url()`, an
//           `@import`, a refresh, an import map, and a script's `fetch`, `import()`, static `import` or `export` from,
//           `new WebSocket`, `new Worker`, `.src =` or request (in a script file, an inline script and an event attribute),
//           whose address has a scheme that reaches a host or starts with `//`, as a browser reads it (a backslash for a
//           slash, tabs and line breaks inside, white space before); a link a reader follows (`<a href>`) loads nothing
//   delivery  development packages and machine folders never reach a delivered file; links and resource addresses
//             use relative paths so they work from a file or a subfolder of a host. All delivered text is held,
//             independently of the sites whose other laws are held. Literal imports, markup, styles and loader lists
//             are judged on decoded literal values, with findings at their source spelling. The script lexer
//             distinguishes strings and comments from regexp and division; its supported lexical forms govern that
//             distinction. A path assembled at run time (including template substitutions and tags) is not read.
//             CSS reads direct import strings and url() positions, not computed addresses or image-set strings.
//             The markup reader knows the named references of generated markup and ASCII path punctuation, not the
//             whole HTML named-reference table or paths assembled across separate nodes. A srcset data address with
//             a payload containing comma then slash may be mistaken for another root-address candidate.
//
// Blind to: a price in a word the page does not show, a price a script writes at run time, a price spelled out
// ("five pounds"), a choice a script draws, an address a script builds from parts or from a constant, a load by
// a stylesheet's other forms (`image-set` without `url()`), and a font or image reached by a relative address that the
// host redirects. The law is about what the build wrote, so it is held here and no browser test holds it.
//
// laws/sites.json sets the scope of the other judgements. An empty list runs only their planted cases;
// the delivery judgement reads every built text file independently of that list.
//
//   node scripts/check/laws.mjs [<site>] [--dry] [--root=<folder>]
import { runBuilt } from "./built.mjs";
import { judge, judgeDelivered } from "./laws/judge.mjs";
import { PLANTS, DELIVERY_PLANTS } from "./laws/plants.mjs";

runBuilt({
	check: "laws",
	plants: PLANTS,
	judge,
	requireHeld: true,
	allSitesJudge: { judge: judgeDelivered, plants: DELIVERY_PLANTS },
	units: [
		["scanned files", "a held site has no built page, stylesheet or script"],
		["scanned texts", "the pages of a held site hold no visible text"],
		["shown choices"],
		["targets"],
	],
});
