// Writes the settings of each rules doc from its rules file, so no value of a rule is typed by hand: in
// docs/<site>/rules/<name>.md, the Settings section becomes a table of
// config/rules/<name>.json, every key and its value; the prose of how a game plays stays as written. The docs
// generator (docs.mjs) gives these docs with the rest, and the `docs` check fails where a written doc differs.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openSourceFiles } from "../repository/source-files.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SECTION = /^## (Its Settings|Its settings|Settings)$/m;
const NEXT = /^## /m;
const MARK = (source) =>
	`<!-- Written by scripts/generate/rules.mjs from ${source}; not edited by hand. -->`;
const LIST = ", ";
const PARTS = "; ";
const QUESTION_SUPPLY_SECTION = /^## Question Supply$/m;
const CONFIG_REFERENCE =
	"The [configuration reference](../config.md) describes the settings.";

// The same keys describe every Forest game in the configuration guide.
const FOREST_RULE_EFFECTS = [
	[["seats"], "Allows the individual seat counts for a game."],
	[["ways"], "Allows the game’s answer modes."],
	[
		["caption"],
		"Chooses the area or service caption used on the game’s cards.",
	],
	[
		["answerBandsByType"],
		"Matches each difficulty type to exported bands. Ladder assigns each exported band to exactly one type.",
	],
	[
		["length"],
		"Sets the round menu in Collect. Setup chooses the shortest length the stock and seats can serve.",
	],
	[
		["independentStock", "randomStarter"],
		"Reserve independent cards and draw the opening seat by lot when the game calls for those rules.",
	],
	[
		["answersPerSeatPerRound"],
		"Sets each seat’s answer quota in a Collect round.",
	],
	[
		["restrictOpeningHand"],
		"Passes over jokers and any card that fills the receiving seat’s list during the opening deal.",
	],
	[["handSize"], "Sets the number of cards in each opening hand."],
	[
		[
			"wrongDrawCount",
			"jackSkipCount",
			"queenExtraCount",
			"kingDrawCount",
			"aceReplaySeatCount",
		],
		"Set the penalty and the effects of a right special card in Last card.",
	],
	[
		["captionShown"],
		"Sets the initial visibility of area captions in Last card, Ladder and Flash cards.",
	],
	[
		["heights", "base"],
		"Set the Ladder heights above the base, where each seat begins. The middle height is the default.",
	],
	[
		["numberWeight", "courtWeight", "aceWeight"],
		"Set how many rungs a right answer rises or a miss falls for each card kind, bounded by the base and the top.",
	],
	[
		["boardSizeBySeats"],
		"Sets the number of cards laid once for each Flash seat count.",
	],
	[
		["hardPlacesPerBoard"],
		"Reserves at least this many independent hard questions on each Flash board.",
	],
	[
		["pointsByPrintedBand"],
		"Sets the points printed on each band of Flash cards.",
	],
	[
		["initialScore"],
		"Set the starting score in Flash; a miss or expiry adds no points.",
	],
	[
		["setSize", "setCredit"],
		"Set how many earned cards of a service make a set and what it scores.",
	],
	[
		["extraOpeningServices", "clockwiseTargetOffset", "rightAnswerCredit"],
		"Set how many extra services Collect needs, which seat it targets and what a right answer scores.",
	],
	[
		["jokerCount"],
		"Sets how many jokers Last card and Collect add to the deck.",
	],
];

// a value as a row says it: a list by commas, an object as its keys and values, a list of objects by semicolons
function said(v) {
	if (Array.isArray(v))
		return v
			.map(said)
			.join(v.some((x) => x && typeof x === "object") ? PARTS : LIST);
	if (v && typeof v === "object")
		return Object.entries(v)
			.map(([k, x]) =>
				x && typeof x === "object" ? `${k} (${said(x)})` : `${k} ${x}`,
			)
			.join(LIST);
	return String(v);
}

function settings(name, rules, source = `config/rules/${name}.json`) {
	const keys = Object.keys(rules).sort();
	return [
		"## Settings",
		"",
		"These values come from the product’s rules configuration.",
		"",
		MARK(source),
		"",
		"| Key | Value |",
		"|---|---|",
		...keys.map(
			(k) => `| \`${k}\` | ${said(rules[k]).replace(/\|/g, "\\|")} |`,
		),
		"",
		CONFIG_REFERENCE,
		"",
	].join("\n");
}

// Ladder alone says how a short supply of hard questions is met; the other games need no such section
function questionSupply(words, name, rules) {
	if (name !== "ladder") return "";
	const weight = rules.numberWeight;
	const rung =
		weight === 1 ? words.quantity.rung.one : words.quantity.rung.many;
	return (
		[
			"## Question Supply",
			"",
			MARK("locales/rules.json"),
			"",
			words.ladder.harder.replace(
				"{numberWeight}",
				rung.replace("{count}", weight),
			),
		].join("\n") + "\n\n"
	);
}

// the rules docs a site's rules give: [path from the repository's root, text], each its written doc with its
// settings rewritten
function rulesDocs(site) {
	const A = join(ROOT, "src", site),
		quiz = site === "cloudballoon",
		dir = join(A, "config", ...(quiz ? [] : ["rules"]));
	if (!openSourceFiles(ROOT).hasPath(dir)) return [];
	const out = [];
	const reading =
		site === "cloudforest"
			? JSON.parse(
					openSourceFiles(ROOT).readFile(
						join(A, "locales", "rules.json"),
						"utf8",
					),
				)
			: null;
	const files = quiz
		? openSourceFiles(ROOT).exists(join(dir, "quiz-rules.json"))
			? ["quiz-rules.json"]
			: []
		: openSourceFiles(ROOT)
				.entries(dir)
				.map((entry) => entry.name)
				.filter((n) => n.endsWith(".json") && !n.endsWith(".schema.json"))
				.sort();
	for (const f of files) {
		const name = quiz ? "quiz" : f.replace(/\.json$/, ""),
			doc = join(ROOT, "docs", site, "rules", name + ".md");
		if (!existsSync(doc)) continue;
		const text = readFileSync(doc, "utf8"),
			at = text.match(SECTION);
		if (!at) continue;
		const head = text.slice(0, at.index),
			rest = text.slice(at.index + at[0].length),
			next = rest.search(NEXT);
		const tail = next < 0 ? "" : rest.slice(next);
		const rules = JSON.parse(
			openSourceFiles(ROOT).readFile(join(dir, f), "utf8"),
		);
		const section = settings(
			name,
			rules,
			quiz ? "config/quiz-rules.json" : undefined,
		);
		const supply = reading ? questionSupply(reading, name, rules) : "";
		const prose = reading ? head.split(QUESTION_SUPPLY_SECTION)[0] : head;
		out.push([
			`docs/${site}/rules/${name}.md`,
			prose + supply + section + (tail ? "\n" + tail : ""),
		]);
	}
	return site === "cloudforest"
		? [...out, ...forestConfigDoc(dir, files)]
		: out;
}

function forestConfigDoc(folder, files) {
	const path = "docs/cloudforest/config.md";
	if (!existsSync(join(ROOT, path))) return [];
	const keys = new Set(
		files.flatMap((file) =>
			Object.keys(
				JSON.parse(openSourceFiles(ROOT).readFile(join(folder, file), "utf8")),
			),
		),
	);
	const text = readFileSync(join(ROOT, path), "utf8");
	const before = "## Game Rules\n\n";
	const after = "\n## Sound Settings";
	const first = text.indexOf(before);
	const last = text.indexOf(after, first);
	if (first < 0 || last < 0)
		throw new Error(path + ": missing Game Rules or Sound Settings heading");
	const rows = FOREST_RULE_EFFECTS.map(([fields, effect]) => [
		fields.filter((field) => keys.has(field)),
		effect,
	]).filter(([fields]) => fields.length);
	const section = [
		before.trimEnd(),
		"",
		"The [game settings](../../src/cloudforest/config/rules/) have a schema beside each game. The build validates the settings and their relationships before using them in setup, the table and the rule sheets.",
		"",
		MARK("config/rules/"),
		"",
		"| Key | Effect |",
		"|---|---|",
		...rows.map(
			([fields, effect]) =>
				"| " +
				fields.map((field) => "\x60" + field + "\x60").join(", ") +
				" | " +
				effect +
				" |",
		),
		"",
		"The compact rule sheets fill their slots with validated settings. [Rules locale](../../src/cloudforest/locales/rules.json)",
		"",
	].join("\n");
	const head = text.slice(0, first);
	return [[path, head + section + text.slice(last)]];
}

export { rulesDocs };
