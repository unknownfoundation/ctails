// Check the published Sunset page against its converted retirements, credits and supplement notices.
import { it } from "node:test";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	readAncestors,
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../src/shared/build/html.mjs";
import { buildSourceFileReader } from "../../../../src/shared/build/source-files.mjs";
import { readFixtureProductRecord } from "../../../../scripts/shared/testing/roots.mjs";

const DATE_LABEL_CLIP_PATH_PATTERN = /\.date-label[^{}]*\{[^}]*clip-path/;

const ENDS_PATTERN = /^ends-/;

const UNOFFICIAL_NOT_AFFILIATED_AMAZON_PATTERN =
	/^Unofficial, not affiliated with Amazon Web Services$/;

const ENTRY_LINKS_PAGE_WHERE_PATTERN =
	/an entry links its page where it is known/;

const EACH_CARD_ENTRY_LINKS_PATTERN =
	/each card or entry links the page it rests on/i;

const MOST_AWS_ACCOUNTS_PATTERN = /most AWS accounts/i;

const DEADLINE_VERSION_PATTERN = /deadline.*version|version.*deadline/i;

const GLOSSARY_PATTERN = /glossary/i;

const READ_TEXT_CONTENT_PATTERN = /^\d+$/;

const CELL_PATTERN = /^cell\b/;

const GONE_SHUT_DOWN_PATTERN = /gone|shut down/i;

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

const BUILT = "dist/cloudsunset/index.html";

const MONTHS = Object.values(
	readSourceRecord(
		buildSourceFileReader(ROOT).read("src/shared/locales/month.mjs", "utf8"),
	),
);

// a row's date: what happens, the day (day, short month, year), and, for an end still ahead, the days left
const ROW_DATE =
	/^(?:Ends|Ended|Closed to new customers|Renamed|Announced) \d{1,2} [A-Z][a-z]{2} \d{4}(?: (?:in \d+ days|tomorrow))?$/;

// the marks a range of months is written with: between its two months, an en dash held by invisible word joiners
const EN_DASH = "–";

const WORD_JOINER = "⁠";

const data = (name) => readFixtureProductRecord("cloudsunset", `${name}.json`);

const about = data("about/site");

const retirements = [
	...data("register/entries"),
	...data("register/versions"),
].map((entry) => entry.record);

const nodes = [
	...listMarkupNodes(parseHtml(readFileSync(join(ROOT, BUILT), "utf8"))),
].filter((n) => n.type === "element");

const byId = (id) => nodes.find((n) => n.attributes.id === id);

const marked = (key) => nodes.find((n) => n.attributes["data-label"] === key);

const inCard = (id) =>
	[...listMarkupNodes(byId(`${id}-card`))].filter((n) => n.type === "element");

it("renders the QuickSight rename artwork as the original package file", () => {
	const rename = byId("quicksight-rename");
	assert.ok(rename, "the QuickSight rename row is missing");
	const artwork = [...listMarkupNodes(rename)].find(
		(node) => node.name === "img",
	);
	assert.equal(
		artwork?.attributes.src,
		"../shared/icons/aws/Arch_Amazon-Quick_64.svg",
	);
});

it("defers images in collapsed shutdown years and loads upcoming artwork eagerly", () => {
	const artworkIn = (id) =>
		[...listMarkupNodes(byId(id))].filter((node) => node.name === "img");
	const collapsed = artworkIn("shut-down");
	const upcoming = artworkIn("end-date-set");
	assert.ok(collapsed.length && upcoming.length);
	assert.ok(collapsed.every((node) => node.attributes.loading === "lazy"));
	assert.ok(upcoming.every((node) => node.attributes.loading !== "lazy"));
});

it("describes deadlines of listed versions without an account usage claim", () => {
	const meaning = readTextContent(marked("meaning.versions"));
	assert.match(meaning, DEADLINE_VERSION_PATTERN);
	assert.doesNotMatch(meaning, MOST_AWS_ACCOUNTS_PATTERN);
});

it("links the AWS glossary from About with a marked word", () => {
	const link = [...listMarkupNodes(byId("about"))].find(
		(n) => n.attributes?.href === about.aws.glossary,
	);
	assert.ok(
		link &&
			[...listMarkupNodes(link)].some(
				(n) =>
					n.attributes?.["data-label"] &&
					GLOSSARY_PATTERN.test(readTextContent(n)),
			),
	);
});

for (const id of ["amazon-chime", "qldb", "cloudendure-dr-govcloud"]) {
	it(`shows only a register note for ${id}`, () => {
		const notes = inCard(id)
			.filter((node) => node.attributes.class === "card-note")
			.map(readTextContent);
		const source = retirements.find((row) => row.id === id).note;
		assert.deepEqual(notes, source ? [source] : []);
	});
}

it("counts a period's rows on its plate as every group plate does", () => {
	const plates = nodes.filter(
		(n) => n.name === "h3" && ENDS_PATTERN.test(n.attributes.id ?? ""),
	);
	assert.equal(plates.length, 5);
	for (const plate of plates) {
		const count = [...listMarkupNodes(plate)].find(
			(n) => n.attributes?.class === "group-count plate-count",
		);
		assert.equal(count?.attributes["data-count"], "rows", plate.attributes.id);
		assert.match(
			readTextContent(count),
			READ_TEXT_CONTENT_PATTERN,
			plate.attributes.id,
		);
	}
});

it("tells each step of the urgency scale by words beside its colour, and gives the steps to rows, Next to go, tiles and plates alike", () => {
	const key = nodes.find((n) => n.attributes.class === "soon-key");
	assert.ok(key, "the page holds no key to the colours of how soon");
	const steps = [...listMarkupNodes(key)]
		.filter((n) => n.attributes?.["data-soon"])
		.map((n) => [n.attributes["data-soon"], readTextContent(n).trim()]);
	assert.deepEqual(steps, [
		["near", "Soon"],
		["mid", "Later"],
		["far", "Far off"],
	]);
	const hasMark = (attribute) =>
		new Set(
			nodes
				.filter((n) => n.attributes[attribute])
				.map((n) => n.attributes[attribute]),
		);
	assert.equal(
		hasMark("data-tone").size,
		0,
		"a second attribute says how soon",
	);
	for (const [selector, holders] of [
		[
			"a row",
			nodes.filter(
				(n) => n.attributes.class === "row" && n.attributes["data-soon"],
			),
		],
		[
			"a Next to go item",
			nodes.filter((n) => n.name === "li" && n.attributes["data-end"]),
		],
		[
			"a tile",
			nodes.filter(
				(n) =>
					CELL_PATTERN.test(n.attributes.class ?? "") &&
					n.attributes["data-group"],
			),
		],
		[
			"a plate's group",
			nodes.filter(
				(n) =>
					n.name === "section" &&
					n.attributes.class === "entry-group" &&
					n.attributes["data-soon"],
			),
		],
	]) {
		assert.ok(holders.length > 0, selector);
		assert.ok(
			holders.every((n) =>
				["near", "mid", "far", "set"].includes(n.attributes["data-soon"]),
			),
			selector,
		);
	}
});

it("names what has ended with the family word in both the group heading and the row dates", () => {
	const shown = nodes
		.filter((n) => n.attributes["data-label"])
		.map((n) => [n.attributes["data-label"], readTextContent(n)]);
	const word = (key) => shown.find(([found]) => found === key)?.[1];
	const heading = byId("shut-down-title");
	const rowDates = nodes.filter(
		(n) =>
			n.attributes.class === "date-label" && readTextContent(n) === "Ended",
	);
	assert.ok(rowDates.length > 0, "the register shows dates for ended entries");
	assert.ok(
		[...listMarkupNodes(heading)].some(
			(n) =>
				n.attributes?.["data-label"] === "status.ended" &&
				readTextContent(n) === "Ended",
		),
	);
	assert.ok(
		rowDates.every((n) => n.attributes["data-label"] === "status.ended"),
	);
	assert.equal(word("tile.gone"), "ended");
	assert.equal(word("group.ended"), "ended in");
	assert.ok(
		!GONE_SHUT_DOWN_PATTERN.test(shown.map(([, text]) => text).join(" ")),
		"a word other than ended names what has ended",
	);
});

it("says the disclaimer once in the head and leaves the maker to the bar and the foot", () => {
	const meta = nodes.find((n) => n.attributes.class === "page-metadata");
	assert.match(readTextContent(meta), UNOFFICIAL_NOT_AFFILIATED_AMAZON_PATTERN);
	assert.deepEqual(
		[...listMarkupNodes(meta)].filter((n) => n.name === "a"),
		[],
	);
});

it("limits the About source claim to entries whose supporting page is known", () => {
	const facts = nodes.find((n) => n.attributes["data-part"] === "facts");
	assert.match(readTextContent(facts), ENTRY_LINKS_PAGE_WHERE_PATTERN);
	assert.doesNotMatch(readTextContent(facts), EACH_CARD_ENTRY_LINKS_PATTERN);
});

it("says in every row what its date is: the word of what happens, then the day written one way, then the days left", () => {
	const rows = nodes.filter((n) => n.attributes.class === "row");
	assert.ok(rows.length > 100);
	for (const row of rows) {
		const when = readTextContent(
			[...listMarkupNodes(row)].find((n) => n.attributes?.class === "row-when"),
		).trim();
		assert.match(when, ROW_DATE, row.attributes.id);
	}
	assert.doesNotMatch(
		readFileSync(join(ROOT, "dist/cloudsunset/cloudsunset.css"), "utf8"),
		DATE_LABEL_CLIP_PATH_PATTERN,
		"a rule hides the word of a row's date",
	);
});

it("names what every date on the page is: the words before it say what happens, in a row, in Next to go, on a tile, on a plate, in the head, in a card and in About", () => {
	const IN_A_LINE = new Set(["li", "p", "div", "h2", "h3", "label", "summary"]);
	const NAMING_WORDS = [
		"Ends",
		"Ended",
		"Closed to new customers",
		"Renamed",
		"Announced",
		"end in",
		"ended in",
		"ended by",
		"since",
		"Date",
		"List checked",
		"AWS announcement read on",
		"pages on",
	];
	// a range of months or a year the date goes on with before the words are read: its other half, written before it
	const RANGE_HALF = new RegExp(
		`(?:\\s|\\d|${MONTHS.join("|")}|[${EN_DASH}${WORD_JOINER}])+$`,
	);
	const lineOf = (time) => {
		let line = time.parent;
		while (!IN_A_LINE.has(line.name)) line = line.parent;
		return line;
	};
	const wordsBefore = (time) => {
		let before = "";
		for (const node of listMarkupNodes(lineOf(time))) {
			if (node === time) break;
			if (node.type === "text") before += node.text;
		}
		return before.replace(RANGE_HALF, "").trim();
	};
	const times = nodes.filter(
		(n) =>
			n.name === "time" &&
			![...readAncestors(n)].some((a) => a.attributes?.class === "ruler"),
	);
	assert.ok(times.length > 300, "few dates were read");
	const unnamed = times.filter(
		(time) => !NAMING_WORDS.some((word) => wordsBefore(time).endsWith(word)),
	);
	assert.deepEqual(
		unnamed.map(
			(time) =>
				`${time.attributes.datetime} after "${wordsBefore(time).slice(-40)}"`,
		),
		[],
	);
	assert.ok(
		times.some((time) =>
			[...readAncestors(time)].some((a) => a.attributes?.class === "next-list"),
		),
		"no date of Next to go was read",
	);
	for (const place of [
		"row-when",
		"cell-when",
		"entry-group-when",
		"dial-label",
		"checked-day",
		"card-days",
	]) {
		assert.ok(
			times.some((time) =>
				[...readAncestors(time)].some((a) =>
					a.attributes?.class?.split(" ").includes(place),
				),
			),
			`no date of ${place} was read`,
		);
	}
});

it("lists in a card the days its row does not show, and none that are unknown", () => {
	const FIELD_WORDS = [
		["announced", "Announced"],
		["closed_to_new", "Closed to new customers"],
		["ends", "Ends"],
	];
	const KEY_FIELD = {
		ends: "ends",
		"closed-to-new": "closed_to_new",
		announced: "announced",
	};
	const written = (iso) => {
		const [year, month, day] = iso.split("-").map(Number);
		return `${day} ${MONTHS[month - 1]} ${year}`;
	};
	let listed = 0;
	for (const r of retirements) {
		const expected = FIELD_WORDS.filter(
			([field]) => r[field] && field !== KEY_FIELD[r.key_day_kind],
		).map(([field, word]) => [word, written(r[field])]);
		const card = inCard(r.id);
		const labels = card.filter((n) => n.name === "dt").map(readTextContent);
		const days = card.filter((n) => n.name === "dd").map(readTextContent);
		assert.deepEqual(
			labels.map((label, i) => [label, days[i]]),
			expected,
			r.id,
		);
		listed += labels.length;
	}
	assert.ok(listed > 0, "no card lists a day");
});

it("says in words a visitor can read alone what a feature or a region entry limits", () => {
	const SCOPE_WORDS = {
		feature: "One feature ends. The service stays.",
		region: "In some Regions",
	};
	let tags = 0;
	for (const r of retirements.filter(
		(observedR) => observedR.scope in SCOPE_WORDS,
	)) {
		const tag = inCard(r.id).find((n) => n.attributes.class === "scope-tag");
		assert.equal(tag && readTextContent(tag), SCOPE_WORDS[r.scope], r.id);
		tags++;
	}
	assert.ok(tags > 0, "no entry limits a feature or a region");
});

it("marks each visible scope word with the retirement record’s scope", () => {
	for (const r of retirements.filter((observedR) =>
		["feature", "region"].includes(observedR.scope),
	)) {
		const label = inCard(r.id).find(
			(n) => n.attributes["data-label"] === `scope.${r.scope}`,
		);
		assert.equal(
			label?.attributes["data-closed-set"],
			"cloudsunset/register#retirements[].scope",
			r.id,
		);
		assert.equal(label.attributes["data-closed-value"], r.scope);
	}
});
