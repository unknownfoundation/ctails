// Visible text in built pages and markup from declared loader parts matches its marked source or an allowed separator.
// The texts check: every visible text of a built page is a word of the site, a text of the data or a text of a supplement,
// and each is exactly what it names: a word is the word its key names, a text of the data is its field word for word. It
// reads each built page and the markup of every declared loader part in a held site's dist/.
//
// Marks (the page carries them; this check never marks a text):
//   data-label="<key>"                    a word of the site (its locales or the family's); data-label-fill gives the
//                                         values of the word's {placeholders}
//   data-field="<product>/<file>#<path>"  a text of the site records: its source address, with a path by
//                                         keys, positions and [key=value] picks (scripts/check/refs.mjs);
//                                         data-field-fill gives the values of the field's {placeholders}
//   data-supplement="<name>[#<path>]"     a text of a supplement of the site or the family
// A fill is JSON that names the source of each placeholder: {"name": {"field": "<ref>"}}, {"kind": {"label": "<key>"}},
// {"x": {"supplement": "<ref>"}} or {"x": {"setting": "cloudforest/config#<path>"}}. A label may supply its own "fill". A bare number fills {count} or a locale's {n}
// or {m}. {"day": {"field": "<ref>"}} gives a day of the data
// as the page writes it ({"day": "YYYY-MM-DD"} a day the page computed, counted apart), and a literal text is a
// finding. A date or a count carries what it is:
//   <time datetime="YYYY-MM-DD|YYYY-MM|YYYY">  a day, a month or a year, its text the family's writing of it
//                                         (scripts/build/dates.mjs, with the site's month.* words); a month's name alone
//                                         only where it opens a range (an allowed dash, then a second time)
//   <time datetime data-field="<ref>">    a day of the data: its datetime is the field's value; a full day the page computed
//                                         carries data-now; computed dates are counted apart
//   data-count="<what it counts>"         a whole number the build counted, digits alone
//   data-address-path                     a link whose text is the path of its own href (no host, query or fragment) and
//                                         nothing else; the mark on an element with no href, or an href that is no web
//                                         address, is a finding (texts/address-path.mjs, shared with pseudo-locale)
// A letter tile's one letter, in a drawing (svg) inside an element of class letter-tile hidden from a screen reader,
// is the drawing's. A text lies in the
// nearest marked element at or above it, and a marked element is compared by the whole text a reader sees in it (words
// added by a marked child included), white space collapsed and the ends trimmed. A text of no marked element must be one of
// the allowed separators in texts/allowed.json, scoped to a site, exact files relative to dist/, and the immediate
// element (tag or tag.class). A part's file covers its records. "between": "time" requires two adjacent month times.
// Each unused file/element is a finding.
// An element holds one mark.
//
// Visible: a text node of the page's body that is not white space alone, outside a script or a style, a template, a
// fallback (`noscript`), a sprite's `defs` or `symbol`; a subtree set `hidden` is read, since a press or a state reveals
// it. Blind to: a text a script writes at run time (Cloud Balloon and Cloud Forest draw part of theirs so; their presses
// tests hold it), a text in an attribute (alt, aria-label, title, placeholder), a text in the head, a text a stylesheet
// writes (`content`), a drawing's letters set as paths, whether a computed date is the right day, and a page whose markup leaves an end tag out beyond the few the
// reader closes (`li`, `dd`, `dt`, `tr`, `td`, `th`, `option`, and `p` at a block tag). The law is about what the build
// wrote, so it is held here and no browser test holds it.
//
// texts/sites.json sets the product scope. An empty list runs the planted cases alone.
//
//   node scripts/check/texts.mjs [<site>] [--dry] [--root=<folder>]
import { allowedRows } from "./texts/allowed.mjs";
import { only } from "./lib.mjs";
import { runBuilt } from "./built.mjs";
import { judge, staleRows } from "./texts/judge.mjs";
import { PLANTS } from "./texts/plants.mjs";
import { partMarkup } from "./texts/parts.mjs";

const allowed = allowedRows();

runBuilt({
	check: "texts",
	plants: PLANTS,
	partMarkup,
	judge: (input) => judge({ allowed, ...input }),
	units: [
		["text nodes", "the pages of a held site hold no visible text"],
		[
			"marked elements",
			"the pages of a held site hold no element marked data-label, data-field or data-supplement",
		],
		["computed dates"],
	],
	after: (results) =>
		staleRows(
			allowed.filter((row) => !only || row.site === only),
			new Set(results.flatMap((result) => [...result.used])),
		),
});
