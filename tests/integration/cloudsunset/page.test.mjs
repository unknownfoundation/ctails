// The built Sunset page: headings, context of an opened entry, the finder, the check day and the day controls.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	listSourceNames,
	resolveSourcePath,
} from "../../../scripts/shared/testing/roots.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent as textOfNode,
} from "../../../src/shared/build/html.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";

import {
	APP,
	BUILT_PAGE,
	BUILT_SCRIPT,
	BUILT_STYLES,
	CHECKED_ON,
	DAY_MS,
	NOON,
	built,
	daysFrom,
	makeBrowser,
	openBuiltRegister,
} from "../../fixtures/cloudsunset/built-page-fixture.mjs";

const endOfCssRule = (source, open, to) => {
	let depth = 1,
		close = open + 1;
	for (; close < to && depth; close++) {
		if (source[close] === "{") depth++;
		else if (source[close] === "}") depth--;
	}
	return close;
};

const ROW_METADATA_GAP_VAR_PATTERN =
	/\.row-metadata\s*\{[^}]*row-gap:\s*var\(--space-1\);/;
const SLICE_PATTERN = /^[\s\S]*;/;
const SINCE_UNKNOWN_PATTERN = /^since-(?:\d{4}|unknown)$/;
const NO_CLOSING_DATE_ANNOUNCED_PATTERN = /with no closing date announced/;
const ROW_MAIN_GAP_VAR_PATTERN = /\.row-main\s*\{[^}]*gap:\s*var\(--space-1\);/;
const WHITESPACE_PATTERN = /\s+/;
const ROW_NAME_WHEN_MOVE_PATTERN = /^(row-name|row-when|row-move)$/;
const BUTTON_PATTERN = /<button\b/;
const ROW_NAME_WHEN_MOVE_EXPRESSION =
	/\.row-(?:name|when|move)[^{}]*\{[^{}]*\bmargin(?:-[\w-]+)?\s*:/;
const ANNOUNCED_PATTERN = /^Announced \d/;
const PASSED_KEY_PATTERN = /\bpassedKey\b/;

const LOCALES = join(APP, "locales");

const SITE_LOCALES = fileURLToPath(
	new URL("../../../src/shared/locales/", import.meta.url),
);

const MONTH_WORDS = Object.values(
	readSourceRecord(
		readFileSync(resolveSourcePath(join(SITE_LOCALES, "month.mjs")), "utf8"),
	),
);

const SHOWING_AS_OF = readSourceRecord(
	readFileSync(resolveSourcePath(join(LOCALES, "announce.mjs")), "utf8"),
).asOf;

// the reader's clocks the page must not open at: a day inside the window other than the check, one long before the
// window, one long after it
const DAYS_AFTER_THE_CHECK = 75;

const BEFORE_THE_WINDOW = "2019-06-01";

const AFTER_THE_WINDOW = "2031-06-01";

const ASKED_MONTH = "2027-03";

const READER_CLOCKS = [
	[
		"a day inside the window, after the check",
		new Date(
			Date.parse(CHECKED_ON + NOON) + DAYS_AFTER_THE_CHECK * DAY_MS,
		).toISOString(),
	],
	["a day before the window", BEFORE_THE_WINDOW + NOON],
	["a day after the window", AFTER_THE_WINDOW + NOON],
];

const PLATE = /<div class="plate">([\s\S]*?)<\/div><\/div>/;

const PLATE_AXIS = /<div class="plate-axis">([\s\S]*?<\/button>)/;

const BUTTON = /<button\b([^>]*)>([\s\S]*?)<\/button>/;

const INLINE_SCRIPT = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;

const CLOCK_READ = /new\s+Date\s*\(\s*\)|\bDate\s*\.\s*now\b/;

const TODAY = /\btoday\b/i;

const TIME = /<time\b/g;

const AT_REST = ":root:not([data-moved])";

const OUT_OF_SIGHT = /\b(?:visibility:\s*hidden|display:\s*none)\b/;

const MIN_REGISTER_ROWS = 100;

const MIN_STYLESHEET_RULES = 100;

const attribute = (attrs, name) =>
	(new RegExp(`\\b${name}="([^"]*)"`).exec(attrs) ?? [])[1] ?? null;

const textOf = (markup) =>
	markup
		.replace(/<[^>]*>/g, "")
		.replace(/\s+/g, " ")
		.trim();

// a day as the page writes it: the day of the month, the month's short word, the year
function written(iso) {
	const [year, month, day] = iso.split("-").map(Number);
	return `${day} ${MONTH_WORDS[month - 1]} ${year}`;
}

// the button that brings the day back stands beside the plate that follows the sun, not in it: it keeps one place
function dialButton(html) {
	const plate = PLATE.exec(html);
	assert.ok(plate, "the page holds no dial plate");
	assert.doesNotMatch(
		plate[1],
		BUTTON_PATTERN,
		"Back stands in the plate that follows the sun",
	);
	const axis = PLATE_AXIS.exec(html);
	const button = axis && BUTTON.exec(axis[1]);
	assert.ok(button, "the dial holds no button beside its plate");
	return { attrs: button[1], inner: button[2], plate: plate[1] };
}

// the rules of a stylesheet that hold at every width: every rule outside a conditional block (@media, @supports, …),
// a @layer's rules included, each as its selector and its body
function rulesAtEveryWidth(css) {
	const rules = [];
	const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
	const walk = (from, to) => {
		let at = from;
		while (at < to) {
			const open = source.indexOf("{", at);
			if (open < 0 || open >= to) return;
			const prelude = source.slice(at, open).replace(SLICE_PATTERN, "").trim();
			const close = endOfCssRule(source, open, to);
			if (prelude.startsWith("@layer")) walk(open + 1, close - 1);
			else if (!prelude.startsWith("@"))
				rules.push({
					selector: prelude,
					body: source.slice(open + 1, close - 1),
				});
			at = close;
		}
	};
	walk(0, source.length);
	return rules;
}

it("puts each entry of No new customers under a heading its row agrees with", () => {
	const nodes = [...listMarkupNodes(parseHtml(built(BUILT_PAGE)))].filter(
		(n) => n.type === "element",
	);
	const sections = nodes.filter((n) =>
		SINCE_UNKNOWN_PATTERN.test(n.attributes.id ?? ""),
	);
	assert.ok(sections.length > 1);
	for (const section of sections) {
		const year = section.attributes.id.slice("since-".length);
		const plate = textOfNode(
			[...listMarkupNodes(section)].find((n) => n.name === "h3"),
		);
		const rows = [...listMarkupNodes(section)]
			.filter((n) => n.attributes?.class === "row-when")
			.map(textOfNode)
			.map((text) => text.trim());
		assert.ok(rows.length > 0, section.attributes.id);
		if (year === "unknown") {
			assert.match(plate, NO_CLOSING_DATE_ANNOUNCED_PATTERN);
			for (const row of rows) assert.match(row, ANNOUNCED_PATTERN, row);
		} else {
			assert.match(plate, new RegExp(`since ${year}`));
			for (const row of rows)
				assert.match(
					row,
					new RegExp(`^Closed to new customers \\d+ \\w+ ${year}`),
					row,
				);
		}
	}
});

it("stands an entry opened by its address alone: its group's name and meaning above it and a way back to the list", async () => {
	const { document } = await openBuiltRegister("#snowball-edge");
	const strip = document.getElementById("entry-context");
	assert.equal(strip.hidden, false);
	assert.equal(
		strip.querySelector(".entry-context-title").textContent,
		"End date set",
	);
	assert.equal(
		strip.querySelector(".entry-context-meaning").textContent,
		"Works until the date, then stops.",
	);
	const back = strip.querySelector(".entry-context-back");
	assert.equal(back.textContent, "Back to the list");
	await back.click();
	assert.equal(strip.hidden, true);
	assert.equal(
		document.getElementById("snowball-edge").classList.contains("is-open"),
		true,
		"the entry stays open",
	);
});

it("shows no context for the list as it opens by itself", async () => {
	const { document } = await openBuiltRegister("");
	assert.equal(document.getElementById("entry-context").hidden, true);
});

it("clearing an empty search reveals the full register again", async () => {
	const { document } = await openBuiltRegister("?q=zzzz");
	const rows = document.querySelectorAll("main .row");
	assert.ok(rows.length > MIN_REGISTER_ROWS);
	assert.ok(
		rows.every((row) => row.parentElement.hidden),
		"nothing matches zzzz, so no row shows",
	);
	assert.equal(document.getElementById("find-empty").hidden, false);
	await document.querySelector(".find-clear").click();
	assert.equal(rows.filter((row) => row.parentElement.hidden).length, 0);
});

it("clearing an empty search resets the finder and its feedback", async () => {
	const { document } = await openBuiltRegister("?q=zzzz");
	const field = document.getElementById("find-input");
	assert.equal(field.value, "zzzz");
	assert.equal(document.getElementById("find-empty").hidden, false);
	await document.querySelector(".find-clear").click();
	assert.equal(field.value, "");
	assert.equal(document.getElementById("find-empty").hidden, true);
	assert.equal(document.querySelector(".find-status").textContent, "");
});

it("updates the gone tile date source with its displayed day and on Back", () => {
	const html = built(BUILT_PAGE);
	const browser = makeBrowser({
		html,
		clock: CHECKED_ON + NOON,
		search: "?at=2027-04",
		arrange({ element, lists }) {
			const parent = element({
				dataset: {
					label: "tile.by",
					labelFill: JSON.stringify({ date: { day: CHECKED_ON } }),
				},
			});
			const time = element({ parentElement: parent });
			lists["[data-now]"] = () => [time];
			return { parent, time };
		},
	});
	const { parent, time } = browser.fixture;
	for (const day of ["2027-04-01", CHECKED_ON]) {
		assert.equal(time.dateTime, day);
		assert.equal(time.textContent, written(day));
		assert.deepEqual(JSON.parse(parent.dataset.labelFill), { date: { day } });
		browser.press(browser.elementById("back"));
	}
});

it("the day controls expose the status of the selected day", () => {
	assert.equal(PASSED_KEY_PATTERN.test(built(BUILT_SCRIPT)), false);
});

it("its script names no new Date() without a day and no Date.now", () => {
	assert.doesNotMatch(built(BUILT_SCRIPT), CLOCK_READ);
});

it("its inline scripts name no new Date() without a day and no Date.now", () => {
	const inline = [...built(BUILT_PAGE).matchAll(INLINE_SCRIPT)].map(
		(m) => m[1],
	);
	assert.ok(inline.length > 0, "the page holds no inline script");
	for (const source of inline) assert.doesNotMatch(source, CLOCK_READ);
});

for (const [which, clock] of READER_CLOCKS) {
	it(`opens at the day the register was checked when the reader's clock says ${which} (${clock.split("T")[0]})`, () => {
		const browser = makeBrowser({
			html: built(BUILT_PAGE),
			clock,
			search: "",
		});
		assert.equal(
			browser.dial.value,
			String(daysFrom(browser.start, CHECKED_ON)),
		);
	});
}

it(`opens at the day an address asks for, ?at=${ASKED_MONTH} its first day, whatever the clock says`, () => {
	const browser = makeBrowser({
		html: built(BUILT_PAGE),
		clock: READER_CLOCKS[0][1],
		search: `?at=${ASKED_MONTH}`,
	});
	assert.equal(
		browser.dial.value,
		String(daysFrom(browser.start, `${ASKED_MONTH}-01`)),
	);
});

it("the dial's button that brings the day back shows a short word, the site's or the family's, and no date", () => {
	const { inner } = dialButton(built(BUILT_PAGE));
	const key = attribute(inner, "data-label");
	assert.ok(key, "the button names no word");
	const [namespace, name] = key.split(".");
	const file = [LOCALES, SITE_LOCALES]
		.map((folder) => resolveSourcePath(join(folder, `${namespace}.mjs`)))
		.find(existsSync);
	assert.ok(file, `no words of ${namespace}`);
	const word = readSourceRecord(readFileSync(file, "utf8"))[name];
	assert.ok(word, `no word ${key}`);
	assert.equal(textOf(inner), word);
	assert.equal(textOf(inner), "Checked day", "the button names where it leads");
	assert.doesNotMatch(inner, TIME);
	assert.ok(!textOf(inner).includes(written(CHECKED_ON)), textOf(inner));
});

it("the dial's plate names one day, once: the dial's date alone holds a <time>", () => {
	const { plate } = dialButton(built(BUILT_PAGE));
	assert.equal(plate.match(TIME)?.length ?? 0, 1);
});

it("the checked-day button announces its action and the exact date of the check", () => {
	const { attrs, inner } = dialButton(built(BUILT_PAGE));
	const name = attribute(attrs, "aria-label");
	assert.equal(textOf(inner), "Checked day");
	assert.equal(name, `Back to the checked day, ${written(CHECKED_ON)}`);
});

it("at rest the button is out of sight at every width: a rule outside every media query hides it until the day is moved", () => {
	const classes = (
		attribute(dialButton(built(BUILT_PAGE)).attrs, "class") ?? ""
	)
		.split(WHITESPACE_PATTERN)
		.filter((c) => c && c !== "action-button");
	assert.ok(classes.length > 0, "the button has no class of its own");
	const rules = rulesAtEveryWidth(built(BUILT_STYLES));
	assert.ok(
		rules.length > MIN_STYLESHEET_RULES,
		`only ${rules.length} rules read`,
	);
	const hiding = rules.filter(
		({ selector, body }) =>
			OUT_OF_SIGHT.test(body) &&
			selector
				.split(",")
				.some(
					(one) =>
						one.includes(AT_REST) &&
						classes.some((c) => new RegExp(`\\.${c}(?![\\w-])`).test(one)),
				),
	);
	assert.ok(
		hiding.length > 0,
		`no rule at every width hides .${classes.join(".")} at rest`,
	);
});

it("with the day moved away, a press on that button brings the dial back to the day of the check, disables it and says the day", () => {
	const html = built(BUILT_PAGE);
	const browser = makeBrowser({
		html,
		clock: CHECKED_ON + NOON,
		search: `?at=${ASKED_MONTH}`,
	});
	const button = browser.elementById(attribute(dialButton(html).attrs, "id"));
	assert.equal(
		button.disabled,
		false,
		"the button cannot be pressed while the day is moved",
	);
	browser.press(button);
	assert.equal(browser.dial.value, String(daysFrom(browser.start, CHECKED_ON)));
	assert.equal(button.disabled, true);
	assert.equal(
		browser.said().textContent,
		SHOWING_AS_OF.replace("{date}", written(CHECKED_ON)),
	);
});

it('holds no "today": not in the built page, not in its script, not in the site\'s words', () => {
	const files = listSourceNames(LOCALES).filter((f) => f.endsWith(".mjs"));
	assert.ok(files.length > 0, "the site has no words");
	const holding = [
		...[BUILT_PAGE, BUILT_SCRIPT].filter((path) => TODAY.test(built(path))),
		...files.filter((f) =>
			TODAY.test(readFileSync(resolveSourcePath(join(LOCALES, f)), "utf8")),
		),
	];
	assert.deepEqual(holding, []);
});

it("gives the three lines of a narrow entry head one spacing step", () => {
	const nodes = [...listMarkupNodes(parseHtml(built(BUILT_PAGE)))];
	const entry = nodes.find((node) => node.attributes?.id === "qldb");
	assert.ok(entry);
	const head = [...listMarkupNodes(entry)].filter((node) =>
		ROW_NAME_WHEN_MOVE_PATTERN.test(node.attributes?.class),
	);
	assert.deepEqual(
		head.map((node) => node.attributes.class),
		["row-name", "row-when", "row-move"],
	);
	const css = built(BUILT_STYLES);
	assert.match(css, ROW_MAIN_GAP_VAR_PATTERN);
	assert.match(css, ROW_METADATA_GAP_VAR_PATTERN);
	assert.doesNotMatch(
		css,
		ROW_NAME_WHEN_MOVE_EXPRESSION,
		"the head fields get their spacing from the group",
	);
});
