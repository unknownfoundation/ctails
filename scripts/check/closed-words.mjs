// Schema enumerations have locale keys, and marked values in pages and declared loader parts display the mapped word.
// The closed-words check: every value of a closed set that a built page shows is shown by its word, and every value of
// such a set has its word in the site's or the family's locales. Each product's data/closed-sets.json holds its named schema enumerations. It reads each built page and the markup of every declared loader part.
//
// Marks (the page carries them; this check never marks a text): an element that shows a value has
// `data-closed-set="<product>/<schema>#<field>"` (the set as the reader names it: `cloudsunset/register#retirements[].status`),
// `data-closed-value="<the value>"` and `data-label="<the key of its word>"`, and its text is the word. closed-words/words.json
// maps, for each set a site shows, each value to the key of its word (`{ "<set>": { "<value>": "<key>" } }`), because no
// rule makes a word's key of its value; a set shown with a value the map lacks, a key that names no word, a row for a value the set
// does not hold, and a row for a set no held page shows are findings. The values of a set are its strings; a `null` of a
// nullable set is no value to show and has no word.
//
// A bare text equal to a raw enum value is a finding. A value embedded in prose or supplied solely by a browser event
// cannot be identified from markup. The check compares each marked word with its key (a plural form of `{ one, many }` passes
// as either). The law is about what the build wrote, so it is held here and no browser test holds it.
//
// closed-words/sites.json sets the product scope. An empty list runs the planted cases alone.
//
//   node scripts/check/closed-words.mjs [<site>] [--dry] [--root=<folder>]
import { pathExists, only, read, rel, report } from "./lib.mjs";
import { runBuilt, checkFile } from "./built.mjs";
import { judge, staleSets } from "./closed-words/judge.mjs";
import { PLANTS } from "./closed-words/plants.mjs";
import { partMarkup } from "./texts/parts.mjs";

// the table of words, read in the tree the run checks; its absence is a finding, said on the count line
const WORDS_FILE = checkFile("closed-words", "words.json");
if (!pathExists(WORDS_FILE))
	report(
		"closed-words",
		[`${rel(WORDS_FILE)}: the table of the closed sets' words is missing`],
		[[0, "tables of words"]],
	);
const words = JSON.parse(read(WORDS_FILE));

runBuilt({
	check: "closed-words",
	plants: PLANTS,
	partMarkup,
	judge: (input) => judge({ words, ...input }),
	units: [
		[
			"shown values",
			"the pages of a held site show no value of a closed set (no element carries data-closed-set and data-closed-value)",
		],
	],
	// A site can show another product's set. Only the full run can prove a mapping unused.
	after: (results) =>
		only
			? []
			: staleSets(
					words,
					new Set(results.flatMap((result) => [...result.shownSets])),
				),
});
