// Planted pages exercise the local text check against the records and locale words it receives.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { partMarkup } from "../../../scripts/check/texts/parts.mjs";
import { parse } from "../../../scripts/check/html.mjs";
import {
	clockText,
	judge as judgePages,
	judgeMarks,
	staleRows,
} from "../../../scripts/check/texts/judge.mjs";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const FIELD =
	"cloudsoup/areas/storage.json#services[id=service-one].statements[id=definition-1].claim";
const SENTENCE = "a/b.json#sentence";
const NAME = "a/b.json#name";
const DAY_FIELD = "a/b.json#ends";
// the dash of a range, held to its ends by word joiners, as an allowed row
const RANGE_DASH = "⁠–⁠";
const scope = { site: "plant", file: "p.html" };
const WITH_DASH = [
	{ ...scope, text: "·", element: "p", why: "a separator" },
	{
		...scope,
		text: RANGE_DASH,
		element: "p",
		between: "time",
		why: "a month range",
	},
];
const DATA = {
	[DAY_FIELD]: "2027-06-30",
	[FIELD]: "One is a store",
	[SENTENCE]: "Amazon S3 stores objects",
	[NAME]: "Amazon EBS",
	"a/b.json#ask": "Which {kind} is {name}?",
	"a/b.json#parts": ["x"],
	"a/b.json#size": 4,
};
// the address of a page of AWS's documentation, and the path of it a link of its own may show as its text
const ADDRESS = "https://docs.aws.amazon.com/efs/latest/ug/features.html";
const ADDRESS_PATH = "docs.aws.amazon.com/…/features.html";
const SUPPLEMENTS = { line: "An unofficial reference" };
const WORDS = {
	"a.kept": "Kept",
	"a.skip": "Skip to the content",
	"a.one": "One",
	"a.two": "Two",
	"a.never": "never",
	"a.service": "service",
	"a.count": "Size {count}",
	"a.thing": { one: "One thing", many: "{count} things" },
	"a.mixed": { one: "One thing", many: "Many things" },
};
const ALLOWED = [{ ...scope, text: "·", element: "span", why: "a separator" }];
const soupRow = {
	site: "cloudsoup",
	files: ["cloudsoup/index.html"],
	element: "i.sep",
	text: "·",
	why: "a separator",
};
const context = {
	resolve: (ref) =>
		ref in DATA
			? { found: true, value: DATA[ref] }
			: { found: false, why: "not in the made data" },
	supplement: (ref) =>
		ref in SUPPLEMENTS
			? { found: true, value: SUPPLEMENTS[ref] }
			: { found: false, why: "not in the made supplements" },
	word: (key) => WORDS[key],
};

function judge(options) {
	let result;
	assert.doesNotThrow(() => {
		result = judgePages(options);
	});
	assert.ok(result, "the judge returns findings and counts");
	return result;
}

const page = (body) => ({
	path: "p.html",
	tree: parse(`<html><head><title>T</title></head><body>${body}</body></html>`),
});
const run = (body, allowed = ALLOWED, used = context) =>
	judge({ site: scope.site, pages: [page(body)], context: used, allowed });
const findingsOf = (body, allowed) => run(body, allowed).findings;
const treeWithRecords = (pageText, words = { a: { b: "Title" } }, more = {}) =>
	makeTree({
		"data/cloudsoup/schemas/index.schema.json": {
			type: "object",
			required: ["areas"],
		},
		"data/cloudsoup/schemas/area.schema.json": {
			type: "object",
			required: ["name"],
		},
		"data/cloudsoup/schemas/cards.schema.json": { type: "array" },
		"data/cloudsoup/schemas/uncovered.schema.json": { type: "array" },
		"data/cloudsoup/index.json": { areas: ["storage"] },
		"data/cloudsoup/areas/storage.json": {
			name: { ref: "cloudsoup/areas/storage.json#name", text: "Storage" },
		},
		"data/cloudsoup/cards/storage.json": [
			{
				name: {
					ref: "cloudsoup/areas/storage.json#services[id=service-one].name",
					text: "One",
				},
				definitions: [{ claim: { ref: FIELD, text: "One is a store" } }],
			},
		],
		"data/cloudsoup/search/uncovered.json": [],
		"dist/cloudsoup/index.html": pageText,
		"src/cloudsoup/pages/config.mjs": {},
		"src/cloudsoup/locales/a.json": words.a,
		"scripts/check/texts/allowed.json": [soupRow],
		...more,
	});

describe("texts judge", () => {
	it("RF.11 renders only question and answer text from a packed quiz area", () => {
		const area = {
			id: "storage",
			areaName: { name: "Storage", field: "area" },
			groups: { bulk: { area: "storage", name: "Bulk", field: "group" } },
			questions: [
				{
					id: "q",
					kind: "what",
					family: "decode",
					ask: "An authored question",
					choices: [],
					services: [],
					thread: [],
				},
			],
			services: {},
		};
		const parts = partMarkup({
			site: "cloudballoon",
			name: "storage",
			content: gzipSync(JSON.stringify(area)).toString("base64"),
			context: { word: () => "What" },
		});
		assert.deepEqual(
			parts.map(({ at }) => at),
			["q"],
		);
		assert.match(parts[0].html, /An authored question/);
	});

	it("rejects a packed quiz area whose groups were removed", () => {
		const area = {
			id: "storage",
			areaName: { name: "Storage", field: "area" },
			groups: {},
			questions: [
				{
					id: "q",
					kind: "what",
					family: "decode",
					ask: "An authored question",
					choices: [],
					services: [],
					thread: [],
				},
			],
			services: {},
		};
		const markup = (record) =>
			partMarkup({
				site: "cloudballoon",
				name: "storage",
				content: gzipSync(JSON.stringify(record)).toString("base64"),
				context: { word: () => "What" },
			});
		assert.equal(markup(area)[0].at, "q");
		assert.throws(
			() => markup({ ...area, groups: undefined }),
			/Invalid quiz area storage/,
		);
	});

	it("checks a clock reading against seconds supplied by a field or a setting", () => {
		const clockContext = {
			...context,
			word: (key) => (key === "timer.reading" ? "{clock}" : WORDS[key]),
		};
		const time = (spec, shown) =>
			`<span data-label="timer.reading" data-label-fill='${JSON.stringify({ clock: spec })}'>${shown}</span>`;
		assert.deepEqual(
			run(
				time({ clock: 120 }, "2:00") +
					time({ clock: { field: "a/b.json#size" } }, "0:04"),
				ALLOWED,
				clockContext,
			).findings,
			[],
		);
		assert.equal(
			run(time({ clock: 120 }, "3:00"), ALLOWED, clockContext).findings.length,
			1,
		);
		assert.equal(
			run(time({ clock: -1 }, "0:01"), ALLOWED, clockContext).findings.length,
			1,
		);
		const setting = (key) => ({ value: key === "quiz.time" ? 60 : undefined });
		const reading = (input) => {
			let text;
			assert.doesNotThrow(() => {
				text = clockText(input, context.resolve, setting);
			});
			return text;
		};
		assert.equal(reading({ setting: "quiz.time" }), "1:00");
		assert.equal(reading(0), "0:00");
		for (const input of [
			null,
			0.5,
			{ setting: "missing" },
			{ setting: "quiz.time", field: "a/b.json#size" },
		]) {
			assert.equal(reading(input), null);
		}
	});

	it("finds a visible text outside every marked element, with its line", () => {
		const findings = findingsOf("<p>Block storage</p>");
		assert.equal(findings.length, 1);
		assert.match(
			findings[0],
			/^p\.html:1: the text "Block storage" lies in no element marked data-label, data-field, data-supplement$/,
		);
	});

	it("quotes the first forty characters of a long unmarked text in its finding", () => {
		const findings = findingsOf(
			"<p>1234567890123456789012345678901234567890X</p>",
		);
		assert.deepEqual(findings, [
			'p.html:1: the text "1234567890123456789012345678901234567890..." lies in no element marked data-label, data-field, data-supplement',
		]);
	});

	it("finds the text that follows a marked element and does not lie in it", () => {
		const findings = findingsOf(
			'<div><b data-label="a.kept">Kept</b> loose</div>',
		);
		assert.equal(findings.length, 1);
		assert.match(findings[0], /"loose" lies in no element/);
	});

	it("passes a text of an unmarked child of a marked element", () => {
		assert.deepEqual(
			findingsOf('<p data-label="a.skip">Skip <span>to the content</span></p>'),
			[],
		);
	});

	it("holds no visible text in a script, a style, a template, a fallback, the head or a sprite’s definitions", () => {
		const body =
			'<script>var a = "x"</script><style>.a{}</style><template>t</template><noscript>n</noscript><svg><defs><text>d</text></defs></svg>';
		const result = run(body);
		assert.deepEqual(result.findings, []);
		assert.equal(result.counts["text nodes"], 0);
	});

	it("holds the text of a hidden subtree like any other, a dialog or a panel a press reveals included", () => {
		const unmarked = findingsOf(
			"<div hidden><p>Revealed by a press</p></div><dialog hidden><p>A dialog</p></dialog>",
		);
		assert.equal(unmarked.length, 2);
		assert.match(
			unmarked[0],
			/"Revealed by a press" lies in no element marked/,
		);
		const marked = run(
			'<div hidden><p data-label="a.kept">Kept</p><p data-label="a.kept">Changed</p></div>',
		);
		assert.equal(marked.findings.length, 1);
		assert.match(
			marked.findings[0],
			/shows "Changed" for the word a\.kept, which is "Kept"/,
		);
		assert.equal(marked.counts["text nodes"], 2);
	});

	it("finds an unmarked letter set inside a drawing", () => {
		assert.equal(findingsOf("<svg><text>S3</text></svg>").length, 1);
	});

	it("passes an allowed separator and finds one that is not allowed", () => {
		assert.deepEqual(findingsOf("<span>·</span>"), []);
		assert.equal(findingsOf("<span>•</span>").length, 1);
	});

	it("passes a field shown word for word, however the markup breaks it into lines and tags", () => {
		assert.deepEqual(
			findingsOf(`<p data-field="${FIELD}">One\n  is <b>a</b> store</p>`),
			[],
		);
	});

	it("finds a text from another field, a letter off its field and a text cut short", () => {
		for (const shown of ["Two is a queue", "One is a Store", "One is"]) {
			const findings = findingsOf(`<p data-field="${FIELD}">${shown}</p>`);
			assert.equal(findings.length, 1, shown);
			assert.match(findings[0], /which differs from its field/);
		}
	});

	it("compares a marked element by the whole text a reader sees, words added inside it by a marked child included", () => {
		const added = findingsOf(
			`<p data-field="${SENTENCE}">Amazon S3 <span data-label="a.never">never</span> stores objects</p>`,
		);
		assert.equal(added.length, 1);
		assert.match(
			added[0],
			/shows "Amazon S3 never stores objects", which differs from its field/,
		);
	});

	it("compares the text with the entities decoded", () => {
		const result = judge({
			pages: [page('<p data-field="f">A &amp; B</p>')],
			context: { resolve: () => ({ found: true, value: "A & B" }) },
		});
		assert.deepEqual(result.findings, []);
	});

	it("finds a mark that names no field, a field that holds no text, two marks on one element and a mark with no value", () => {
		assert.match(
			findingsOf('<p data-field="a/b.json#none">x</p>')[0],
			/names no field: not in the made data/,
		);
		assert.match(
			findingsOf('<p data-field="a/b.json#parts">x</p>')[0],
			/names a field that holds no text/,
		);
		assert.match(
			findingsOf(
				`<p data-label="a.kept" data-field="${FIELD}">One is a store</p>`,
			)[0],
			/carries data-label and data-field: one source a text/,
		);
		assert.match(
			findingsOf('<p data-field="">x</p>')[0],
			/carries data-field with no value/,
		);
	});

	it("shows a word as the key names it, in either form of a plural word, and finds any other text", () => {
		assert.deepEqual(findingsOf('<p data-label="a.kept">Kept</p>'), []);
		assert.deepEqual(
			findingsOf(
				'<p data-label="a.mixed">One thing</p><p data-label="a.mixed">Many things</p>',
			),
			[],
		);
		const other = findingsOf(
			'<p data-label="a.kept">Costs nothing, used by 4 million teams</p>',
		);
		assert.equal(other.length, 1);
		assert.match(
			other[0],
			/shows "Costs nothing, used by 4 million teams" for the word a\.kept, which is "Kept"/,
		);
		assert.match(
			findingsOf('<p data-label="a.mixed">Some things</p>')[0],
			/which is "One thing" or "Many things"/,
		);
	});

	it("finds a key that names no word, and a key that names a part of the words and no word", () => {
		assert.match(
			findingsOf('<p data-label="a.nothing">x</p>')[0],
			/data-label="a\.nothing" names no word of the site or the family/,
		);
		assert.match(
			findingsOf('<p data-label="a">x</p>')[0],
			/names no word of the site or the family/,
		);
		for (const word of [null, 3, { one: "One" }, { many: "Many" }]) {
			assert.deepEqual(
				run('<p data-label="bad">x</p>', ALLOWED, {
					...context,
					word: (key) => (key === "bad" ? word : WORDS[key]),
				}).findings,
				[
					'p.html:1: <p> data-label="bad" names no word of the site or the family',
				],
			);
		}
	});

	it("counts hidden bowl initials as decoration only when they are separate single letters", () => {
		const bowl = (group, text, options = 'class="bowl" aria-hidden="true"') =>
			`<svg ${options}><g class="${group}"><text>${text}</text></g></svg>`;
		assert.deepEqual(findingsOf(bowl("bowl-l", "A")), []);
		for (const drawing of [
			bowl("other", "A"),
			bowl("bowl-l", "A", 'class="bowl" aria-hidden="false"'),
			bowl("bowl-l", "A", 'aria-hidden="true"'),
			bowl("bowl-l", "A<tspan></tspan>"),
		])
			assert.deepEqual(findingsOf(drawing), [
				'p.html:1: the text "A" lies in no element marked data-label, data-field, data-supplement',
			]);
	});

	it("counts authored quote paragraphs in the section and returns the offending total", () => {
		const count = (
			shown,
		) => `<section><span data-count="AWS's texts of the section">${shown}</span>
      <p class="aws"></p><div class="aws"></div><p class="other"></p>
      <div class="sec-quotes"><p class="aws"></p><div class="table-quotes"><p class="aws"></p></div></div>
    </section>`;
		assert.deepEqual(findingsOf(count(2)), []);
		assert.deepEqual(findingsOf(count(3)), [
			`p.html:1: <span> counts 2 for "AWS's texts of the section", shows 3`,
		]);
	});

	it("binds separator allowances only to their site and declared page, including its fragment", () => {
		const row = { ...scope, text: "·", element: "i", why: "A separator" };
		const check = (site, path) =>
			judge({
				site,
				pages: [{ ...page("<i>·</i>"), path }],
				context,
				allowed: [row],
			});
		assert.deepEqual(check(scope.site, scope.file).findings, []);
		assert.deepEqual(check(scope.site, scope.file + "#part").findings, []);
		for (const [site, path] of [
			["other", scope.file],
			[scope.site, scope.file + ".old"],
		]) {
			assert.deepEqual(check(site, path).findings, [
				`${path}:1: the text "·" lies in no element marked data-label, data-field, data-supplement`,
			]);
		}
	});

	it("checks grouped number references before accepting the value they name", () => {
		const fields = { zero: 0, negative: -1, decimal: 1.5 };
		const count = {
			...context,
			resolve: (key) => ({
				found: Object.hasOwn(fields, key),
				value: fields[key],
				why: "unknown field",
			}),
		};
		const check = (number) =>
			run(
				`<p data-label="a.count" data-label-fill='${JSON.stringify({ count: { number } })}'>Size 0</p>`,
				ALLOWED,
				count,
			).findings;
		assert.deepEqual(check({ field: "zero" }), []);
		assert.match(
			check({ field: "zero", extra: true })[0],
			/a grouped number without a field reference/,
		);
		for (const field of ["negative", "decimal"]) {
			assert.match(check({ field })[0], /holds no nonnegative whole number/);
		}
	});

	it("checks each name in a disjunction against its field, in order, with the English list punctuation", () => {
		const names = {
			"a/b.json#west": "West",
			"a/b.json#east": "East",
			"a/b.json#north": "North",
		};
		const fields = Object.keys(names);
		const areas = {
			...context,
			word: (key) =>
				key === "home.noQuestions" ? "No questions on {areas}." : undefined,
			resolve: (ref) =>
				Object.hasOwn(names, ref)
					? { found: true, value: names[ref] }
					: context.resolve(ref),
		};
		const findings = (refs, shown) => {
			const fill = JSON.stringify({ areas: { disjunction: refs } });
			return run(
				`<p data-label="home.noQuestions" data-label-fill='${fill}'>No questions on ${shown}.</p>`,
				ALLOWED,
				areas,
			).findings;
		};
		assert.deepEqual(findings(fields.slice(0, 1), "West"), []);
		assert.deepEqual(findings(fields.slice(0, 2), "West or East"), []);
		assert.deepEqual(findings(fields, "West, East or North"), []);
		for (const wrong of [
			"West, South or North",
			"East, West or North",
			"West, East, or North",
		]) {
			assert.match(
				findings(fields, wrong)[0],
				/shows .* for the word home.noQuestions/,
			);
		}
		assert.match(
			findings([fields[0], "East"], "West or East")[0],
			/East.*names no field/,
		);
		assert.match(
			findings([fields[0], "a/b.json#parts"], "West or x")[0],
			/parts.*holds no text/,
		);
		for (const invalid of [[], null, fields[0], [null]]) {
			assert.match(findings(invalid, "")[0], /field reference/);
		}
	});

	it("checks a grouped count against the referenced whole number", () => {
		const field = "a/b.json#count";
		const count = {
			...context,
			word: (key) => (key === "a.count" ? "{n} cards" : undefined),
			resolve: (ref) =>
				ref === field ? { found: true, value: 1250 } : context.resolve(ref),
		};
		const findings = (ref, shown) =>
			run(
				'<p data-label="a.count" data-label-fill=\'' +
					JSON.stringify({ n: { number: { field: ref } } }) +
					"'>" +
					shown +
					" cards</p>",
				ALLOWED,
				count,
			).findings;
		assert.deepEqual(findings(field, "1,250"), []);
		assert.match(findings(field, "1,251")[0], /shows "1,251 cards"/);
		assert.match(findings(field, "1250")[0], /shows "1250 cards"/);
		assert.match(findings(NAME, "1,250")[0], /nonnegative whole number/);
	});

	it("counts a comma separating marked list values and keeps checking the enclosing sentence", () => {
		const refs = [FIELD, NAME, SENTENCE];
		const fill = JSON.stringify({ areas: { disjunction: refs } });
		const fields = refs.map(
			(ref) => `<span data-field="${ref}">${DATA[ref]}</span>`,
		);
		const words = {
			...context,
			word: (key) => (key === "a.list" ? "Try {areas}." : WORDS[key]),
		};
		const comma = [
			{ ...scope, element: "p", text: ",", why: "separates the list items" },
		];
		const list = (separator) =>
			run(
				`<p data-label="a.list" data-label-fill='${fill}'>Try ${fields[0]}${separator} ${fields[1]} or ${fields[2]}.</p>`,
				comma,
				words,
			);
		const correct = list(",");
		assert.deepEqual(correct.findings, []);
		assert.deepEqual([...correct.used], comma);
		assert.match(list(";").findings[0], /for the word a.list/);
		const punctuationWord = run('<p data-label="a.comma">,</p>', comma, {
			...context,
			word: (key) => (key === "a.comma" ? "," : WORDS[key]),
		});
		assert.deepEqual([...punctuationWord.used], []);
		const oneField = run(
			`<p data-label="a.sentence">Try ${fields[0]},<span> then stop.</span></p>`,
			comma,
			{
				...context,
				word: (key) =>
					key === "a.sentence" ? "Try One is a store, then stop." : WORDS[key],
			},
		);
		assert.deepEqual(oneField.findings, []);
		assert.deepEqual([...oneField.used], []);
	});

	it("checks a word with placeholders as the word with its values put in", () => {
		assert.deepEqual(
			findingsOf(
				'<p data-label="a.count" data-label-fill=\'{"count":4}\'>Size 4</p>',
			),
			[],
		);
		assert.match(
			findingsOf(
				'<p data-label="a.count" data-label-fill=\'{"count":4}\'>Size 5</p>',
			)[0],
			/differs|which is/,
		);
		assert.match(
			findingsOf('<p data-label="a.count">Size 4</p>')[0],
			/with the placeholders \{count\} and carries no data-label-fill/,
		);
		assert.deepEqual(
			findingsOf(
				'<p data-label="a.thing" data-label-fill=\'{"count":3}\'>3 things</p><p data-label="a.thing" data-label-fill=\'{"count":1}\'>One thing</p>',
			),
			[],
		);
	});

	it("uses the named count to choose a plural form when the fill also supplies n", () => {
		const entries = {
			...WORDS,
			"a.rows": { one: "One row, group {n}", many: "{count} rows, group {n}" },
			"a.list": { one: "One row", many: "{n} rows" },
		};
		const words = { ...context, word: (key) => entries[key] };
		const check = (key, fill, shown) =>
			run(
				`<p data-label="${key}" data-label-fill='${JSON.stringify(fill)}'>${shown}</p>`,
				[],
				words,
			).findings;
		assert.deepEqual(
			check("a.rows", { count: 1, n: 2 }, "One row, group 2"),
			[],
		);
		assert.deepEqual(
			check("a.rows", { n: 1, count: 2 }, "2 rows, group 1"),
			[],
		);
		assert.deepEqual(check("a.list", { n: 3 }, "3 rows"), []);
		assert.match(
			check("a.list", { n: 3 }, "One row")[0],
			/for the word a.list/,
		);
	});

	it("checks only selected marked elements", () => {
		const html =
			'<p data-label="a.kept">Kept</p>\n<span data-label="a.kept">Wrong</span>';
		const check = (select) => judgeMarks({ page: page(html), context, select });
		assert.deepEqual(
			check((node) => node.name === "p"),
			{ findings: [], markedElements: 1, computedDates: 0 },
		);
		assert.deepEqual(
			check((node) => node.name === "span"),
			{
				findings: [
					'p.html:2: <span> shows "Wrong" for the word a.kept, which is "Kept"',
				],
				markedElements: 1,
				computedDates: 0,
			},
		);
	});

	it("requires an explicit separator between both months of a range", () => {
		const separator = { element: "p", text: RANGE_DASH, between: "time" };
		const html = `<p><time datetime="2027-03">Mar</time>${RANGE_DASH}<time datetime="2027-07">Jul 2027</time></p>`;
		const check = (body, row = separator) =>
			judgeMarks({ page: page(body), context, separators: [row] });
		assert.deepEqual(check(html), {
			findings: [],
			markedElements: 2,
			computedDates: 2,
		});
		const withoutEnd = html.replace(
			'<time datetime="2027-07">Jul 2027</time>',
			'<span datetime="2027-07">Jul 2027</span>',
		);
		assert.deepEqual(check(withoutEnd).findings, [
			'p.html:1: <time> shows "Mar" for the month 2027-03, written "Mar 2027"',
		]);
		assert.deepEqual(
			check(html, { ...separator, element: "section" }).findings,
			[
				'p.html:1: <time> shows "Mar" for the month 2027-03, written "Mar 2027"',
			],
		);
	});

	it("checks the words and sources inside a translated phrase filling another phrase", () => {
		const words = {
			...WORDS,
			"a.outer": "Result: {line}",
			"a.line": "{kind} {name}",
		};
		const check = (line, seen) =>
			run(
				`<p data-label="a.outer" data-label-fill='${JSON.stringify({ line })}'>Result: ${seen}</p>`,
				[],
				{ ...context, word: (key) => words[key] },
			).findings;
		const line = {
			label: "a.line",
			fill: { kind: { label: "a.service" }, name: { field: NAME } },
		};
		assert.deepEqual(check(line, "service Amazon EBS"), []);
		assert.match(
			check(line, "store Amazon EBS")[0],
			/shows "Result: store Amazon EBS"/,
		);
		assert.match(check({ label: "a.line" }, "{kind} {name}")[0], /placeholder/);
		assert.match(
			check(
				{ ...line, fill: { ...line.fill, name: "Amazon EBS" } },
				"service Amazon EBS",
			)[0],
			/literal/,
		);
		assert.match(
			check(
				{ ...line, fill: { ...line.fill, kind: { label: "a.missing" } } },
				"service Amazon EBS",
			)[0],
			/a\.missing.*names no word/,
		);
		assert.match(
			check({ ...line, field: NAME }, "service Amazon EBS")[0],
			/one source/,
		);
		const nested = { label: "a.outer", fill: { line } };
		assert.deepEqual(check(nested, "Result: service Amazon EBS"), []);
	});

	it("checks each numeric locale slot by name even when the locale reorders or repeats it", () => {
		const score = (n, m, seen) =>
			run(
				`<p data-label="a.score" data-label-fill='${JSON.stringify({ n, m })}'>${seen}</p>`,
				[],
				{ ...context, word: () => "{m} total, {n} of {m}" },
			).findings;
		assert.deepEqual(score(0, 7, "7 total, 0 of 7"), []);
		assert.match(score(0, 7, "0 total, 7 of 0")[0], /shows "0 total, 7 of 0"/);
		for (const invalid of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
			assert.match(
				score(2, invalid, `${invalid} total, 2 of ${invalid}`)[0],
				/whole number/,
			);
		}
	});

	it("excuses a range dash only between months in its named element, file and site", () => {
		const row = {
			site: "sunset",
			file: "p.html",
			element: "span.sub-when",
			between: "time",
			text: RANGE_DASH,
			why: "a month range",
		};
		const start = '<time datetime="2027-03">Mar 2027</time>',
			end = '<time datetime="2027-04">Apr 2027</time>';
		const range = `${start}${RANGE_DASH}${end}`;
		const check = (body, file = row.file, site = row.site) =>
			judge({
				site,
				pages: [{ ...page(body), path: file }],
				context,
				allowed: [row],
			});
		const right = `<span class="sub-when">${range}</span>`;
		assert.deepEqual(check(right).findings, []);
		for (const wrong of [
			`<p>${range}</p>`,
			`<p class="sub-when">${range}</p>`,
			`<span class="sub-when">${RANGE_DASH}</span>`,
			`<span class="sub-when">${start}${RANGE_DASH}<time datetime="2027">2027</time></span>`,
		]) {
			assert.match(check(right + wrong).findings[0], /lies in no element/);
		}
		assert.match(
			check(right, "other/p.html").findings[0],
			/lies in no element/,
		);
		assert.match(
			check(right, row.file, "other").findings[0],
			/lies in no element/,
		);
		const unused = { ...row, element: "span.cell-when" };
		assert.deepEqual(staleRows([row, unused], check(right).used), [
			`p.html: <span.cell-when> uses no allowed text "${RANGE_DASH}" (a month range)`,
		]);
	});

	it("checks a template as its field with its values put in, each value taken from its source", () => {
		const fill =
			'{"kind":{"label":"a.service"},"name":{"field":"a/b.json#name"}}';
		assert.deepEqual(
			findingsOf(
				`<p data-field="a/b.json#ask" data-field-fill='${fill}'>Which service is Amazon EBS?</p>`,
			),
			[],
		);
		assert.match(
			findingsOf(
				`<p data-field="a/b.json#ask" data-field-fill='${fill}'>Which service is Amazon EFS?</p>`,
			)[0],
			/differs from its field/,
		);
	});

	it("finds a value of a fill that is a literal text, however right it looks, or a number for a slot that is no count", () => {
		const literal = findingsOf(
			'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":"service","name":"Amazon EBS"}\'>Which service is Amazon EBS?</p>',
		);
		assert.equal(literal.length, 1);
		assert.match(
			literal[0],
			/gives the literal "service" for \{kind\}: a value names its source/,
		);
		const invented = findingsOf(
			'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":{"label":"a.service"},"name":"Amazon Invented"}\'>Which service is Amazon Invented?</p>',
		);
		assert.match(
			invented[0],
			/gives the literal "Amazon Invented" for \{name\}/,
		);
		const number = findingsOf(
			'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":{"label":"a.service"},"name":9000}\'>Which service is 9000?</p>',
		);
		assert.match(
			number[0],
			/gives the number 9000 for \{name\}; a bare number requires a numeric slot/,
		);
	});

	it("takes a number for {count}, and shows a field that holds a number as it stands", () => {
		const counted = {
			resolve: () => ({ found: true, value: "{count} services" }),
			word: () => undefined,
		};
		assert.deepEqual(
			judge({
				pages: [
					page(
						'<p data-field="f" data-field-fill=\'{"count":9000}\'>9000 services</p>',
					),
				],
				context: counted,
			}).findings,
			[],
		);
		assert.deepEqual(findingsOf('<p data-field="a/b.json#size">4</p>'), []);
	});

	it("finds a value whose source names no field, holds no text or names no word", () => {
		const wrong = (spec) =>
			findingsOf(
				`<p data-field="a/b.json#ask" data-field-fill='{"kind":{"label":"a.service"},"name":${spec}}'>x</p>`,
			)[0];
		assert.match(
			wrong('{"field":"a/b.json#none"}'),
			/gives \{name\} from "a\/b\.json#none", which names no field: not in the made data/,
		);
		assert.match(
			wrong('{"field":"a/b.json#parts"}'),
			/gives \{name\} from "a\/b\.json#parts", which holds no text/,
		);
		assert.match(
			wrong('{"label":"a.nothing"}'),
			/gives \{name\} from the word a\.nothing, which names no word/,
		);
		assert.match(
			wrong('{"supplement":"nothing"}'),
			/gives \{name\} from "nothing", which names no field: not in the made supplements/,
		);
		assert.match(wrong('{"unknown":"x"}'), /gives no source for \{name\}/);
	});

	it("finds a template shown with no fill, a value missing from the fill and a value the template has no place for", () => {
		assert.match(
			findingsOf('<p data-field="a/b.json#ask">Which {kind} is {name}?</p>')[0],
			/with the placeholders \{kind\}, \{name\} and carries no data-field-fill/,
		);
		assert.match(
			findingsOf(
				'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":{"label":"a.service"}}\'>Which service is {name}?</p>',
			)[0],
			/gives no value for the placeholder \{name\}/,
		);
		assert.match(
			findingsOf(
				'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":{"label":"a.service"},"name":{"field":"a/b.json#name"},"z":1}\'>Which service is Amazon EBS?</p>',
			)[0],
			/gives a value for \{z\}, which the template does not hold/,
		);
	});

	it("finds a template with one placeholder shown with no fill, and a fill that is no object of values", () => {
		const single = {
			resolve: () => ({ found: true, value: "Which is {name}?" }),
			word: () => undefined,
		};
		const one = judge({
			pages: [page('<p data-field="f">Which is {name}?</p>')],
			context: single,
		});
		assert.match(
			one.findings[0],
			/with the placeholders \{name\} and carries no data-field-fill/,
		);
		for (const fill of ["null", '"text"', "[1]", "not json"]) {
			const result = judge({
				pages: [page(`<p data-field="f" data-field-fill='${fill}'>x</p>`)],
				context: single,
			});
			assert.match(
				result.findings[0],
				fill === "not json"
					? /data-field-fill is not JSON/
					: /data-field-fill is not an object of values/,
				fill,
			);
		}
	});

	it("holds a text of a supplement to its supplement, and finds one that is not there", () => {
		assert.deepEqual(
			findingsOf('<p data-supplement="line">An unofficial reference</p>'),
			[],
		);
		assert.match(
			findingsOf('<p data-supplement="line">An official reference</p>')[0],
			/differs from its field/,
		);
		assert.match(
			findingsOf('<p data-supplement="nothing">x</p>')[0],
			/names no field: not in the made supplements/,
		);
	});

	it("finds an entity the reader of the pages does not know", () => {
		assert.match(
			findingsOf('<p data-label="a.kept">Kept &bogus; b</p>')[0],
			/holds an entity the reader of the pages does not know/,
		);
	});

	it("counts the visible text nodes, the marked elements and, apart, the dates the page computed", () => {
		const result = run(
			'<p data-label="a.one">One</p><p data-label="a.two">Two</p>',
		);
		assert.deepEqual(result.counts, {
			"text nodes": 2,
			"marked elements": 2,
			"computed dates": 0,
		});
		const dates = run(
			`<time datetime="2026-12-07" data-now>7 Dec 2026</time><time datetime="2027-06-30" data-field="${DAY_FIELD}">30 Jun 2027</time>`,
		);
		assert.deepEqual(dates.counts, {
			"text nodes": 2,
			"marked elements": 2,
			"computed dates": 1,
		});
	});

	it("passes a day, a month, a year, and a month alone where it opens a range, as the family writes them, and finds them written otherwise", () => {
		assert.deepEqual(
			findingsOf(
				`<p><time datetime="2026-12-07" data-now>7 Dec 2026</time> <time datetime="2026-11">Nov 2026</time> <time datetime="2027">2027</time> <time datetime="2027-03">Mar</time>${RANGE_DASH}<time datetime="2027-07">Jul 2027</time></p>`,
				WITH_DASH,
			),
			[],
		);
		assert.match(
			findingsOf('<p><time datetime="2027-03">Mar</time></p>', WITH_DASH)[0],
			/shows "Mar" for the month 2027-03, written "Mar 2027"$/,
		);
		assert.match(
			findingsOf(
				'<p><time datetime="2027-03">Mar</time>·<time datetime="2027-07">Jul 2027</time></p>',
				WITH_DASH,
			)[0],
			/shows "Mar" for the month 2027-03/,
		);
		assert.match(
			findingsOf('<time datetime="2026-12-07" data-now>8 Dec 2026</time>')[0],
			/shows "8 Dec 2026" for the day 2026-12-07, written "7 Dec 2026"$/,
		);
		assert.match(
			findingsOf('<time datetime="2026-11">Nov 2027</time>')[0],
			/for the month 2026-11/,
		);
		assert.match(
			findingsOf('<time datetime="2027">2026</time>')[0],
			/for the year 2027/,
		);
	});

	it("writes a day with the site's own month words where it has them", () => {
		const months = Object.fromEntries(
			[
				"jan",
				"feb",
				"mar",
				"apr",
				"may",
				"jun",
				"jul",
				"aug",
				"sep",
				"oct",
				"nov",
				"dec",
			].map((key, i) => [`month.${key}`, `M${i + 1}`]),
		);
		const own = { ...context, word: (key) => months[key] ?? WORDS[key] };
		assert.deepEqual(
			run(
				'<time datetime="2026-12-07" data-now>7 M12 2026</time>',
				ALLOWED,
				own,
			).findings,
			[],
		);
		assert.equal(
			run(
				'<time datetime="2026-12-07" data-now>7 Dec 2026</time>',
				ALLOWED,
				own,
			).findings.length,
			1,
		);
	});

	it("finds a datetime of no day, month or year, a day the calendar lacks, and a <time> with no datetime", () => {
		assert.match(
			findingsOf('<time datetime="7 Dec">7 Dec</time>')[0],
			/datetime="7 Dec" is no day, month or year/,
		);
		assert.match(
			findingsOf('<time datetime="2026-02-30">30 Feb 2026</time>')[0],
			/datetime="2026-02-30" is no day, month or year/,
		);
		assert.match(
			findingsOf("<time>7 Dec 2026</time>")[0],
			/"7 Dec 2026" lies in no element marked/,
		);
	});

	it("passes a count of digits alone, and finds other text and a count that names nothing it counts", () => {
		assert.deepEqual(
			findingsOf(
				'<section><span data-count="rows">1</span><div class="row"></div></section>',
			),
			[],
		);
		assert.match(
			findingsOf('<span data-count="rows">17 rows</span>')[0],
			/for a count, which is a whole number alone/,
		);
		assert.match(
			findingsOf('<span data-count="rows">-1</span>')[0],
			/for a count/,
		);
		assert.match(
			findingsOf('<span data-count="">17</span>')[0],
			/carries data-count with no value/,
		);
	});

	it("reads a datetime only on a <time>: a count that carries one is judged as a count", () => {
		assert.deepEqual(
			findingsOf(
				'<section><span data-count="rows" datetime="2026">0</span></section>',
			),
			[],
		);
	});

	it("finds a derived text that carries a mark as well", () => {
		assert.match(
			findingsOf('<span data-count="rows" data-label="a.one">1</span>')[0],
			/one source a text/,
		);
	});

	it("fills a word with a day as the page writes it, and finds a day written otherwise or a value that is no day", () => {
		const words = {
			...context,
			word: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};
		const fill = '{"date":{"day":"2026-11-22"}}';
		assert.deepEqual(
			run(
				`<p data-label="a.checked" data-label-fill='${fill}'>Checked <time datetime="2026-11-22" data-now>22 Nov 2026</time></p>`,
				ALLOWED,
				words,
			).findings,
			[],
		);
		assert.match(
			run(
				`<p data-label="a.checked" data-label-fill='${fill}'>Checked 23 Nov 2026</p>`,
				ALLOWED,
				words,
			).findings[0],
			/shows "Checked 23 Nov 2026" for the word a.checked/,
		);
		assert.match(
			run(
				'<p data-label="a.checked" data-label-fill=\'{"date":{"day":"soon"}}\'>Checked soon</p>',
				ALLOWED,
				words,
			).findings[0],
			/gives \{date\} the day "soon", which is no day/,
		);
	});

	it("reads no letter of a letter tile hidden from a screen reader, and holds any other text of a drawing or a hidden element", () => {
		assert.deepEqual(
			findingsOf(
				'<span class="row-icon letter-tile" aria-hidden="true"><svg viewBox="0 0 24 24"><text>D</text></svg></span>',
			),
			[],
		);
		assert.match(
			findingsOf(
				'<span class="letter-tile" aria-hidden="true"><svg viewBox="0 0 24 24"><text>DB</text></svg></span>',
			)[0],
			/"DB" lies in no element marked/,
		);
		assert.match(
			findingsOf(
				'<span aria-hidden="true"><svg viewBox="0 0 24 24"><text>Shut down 2025</text></svg></span>',
			)[0],
			/"Shut down 2025" lies in no element marked/,
		);
		assert.match(
			findingsOf(
				'<span class="letter-tile"><svg viewBox="0 0 24 24"><text>D</text></svg></span>',
			)[0],
			/"D" lies in no element marked/,
		);
		assert.match(
			findingsOf('<svg viewBox="0 0 24 24"><text>D</text></svg>')[0],
			/"D" lies in no element marked/,
		);
		assert.match(
			findingsOf('<span aria-hidden="true">Storage</span>')[0],
			/"Storage" lies in no element marked/,
		);
	});

	it("holds a day of the data to its field: its datetime the field's value, its text the day written", () => {
		assert.deepEqual(
			findingsOf(
				`<time datetime="2027-06-30" data-field="${DAY_FIELD}">30 Jun 2027</time>`,
			),
			[],
		);
		assert.match(
			findingsOf(
				`<time datetime="2031-01-01" data-field="${DAY_FIELD}">1 Jan 2031</time>`,
			)[0],
			/datetime="2031-01-01" differs from its field a\/b\.json#ends: "2027-06-30"$/,
		);
		assert.match(
			findingsOf(
				`<time datetime="2027-06-30" data-field="${DAY_FIELD}">1 Jul 2027</time>`,
			)[0],
			/shows "1 Jul 2027" for the day 2027-06-30/,
		);
		assert.match(
			findingsOf(
				'<time datetime="2027-06-30" data-field="a/b.json#none">30 Jun 2027</time>',
			)[0],
			/data-field="a\/b\.json#none" names no field/,
		);
		assert.match(
			findingsOf(
				`<time datetime="2027-06-30" data-field="${DAY_FIELD}" data-label="a.one">30 Jun 2027</time>`,
			)[0],
			/one source a text/,
		);
	});

	it("fills a word with a day of the data by its field, and finds a day the field does not hold or a field that is no day", () => {
		const words = {
			...context,
			word: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};
		const fill = (ref) => `{"date":{"day":{"field":"${ref}"}}}`;
		assert.deepEqual(
			run(
				`<p data-label="a.checked" data-label-fill='${fill(DAY_FIELD)}'>Checked <time datetime="2027-06-30" data-field="${DAY_FIELD}">30 Jun 2027</time></p>`,
				ALLOWED,
				words,
			).findings,
			[],
		);
		const markedSpan = `<p data-label="a.checked" data-label-fill='${fill(DAY_FIELD)}'>Checked <span data-field="${DAY_FIELD}">30 Jun 2027</span></p>`;
		assert.match(
			run(markedSpan, ALLOWED, words).findings[0],
			/the day must carry data-field="a\/b\.json#ends" on its time/,
		);
		assert.match(
			run(
				`<p data-label="a.checked" data-label-fill='${fill(DAY_FIELD)}'>Checked <time datetime="1999-01-01" data-now>1 Jan 1999</time></p>`,
				ALLOWED,
				words,
			).findings[0],
			/shows "Checked 1 Jan 1999" for the word a\.checked/,
		);
		assert.match(
			run(
				`<p data-label="a.checked" data-label-fill='${fill(NAME)}'>Checked Amazon EBS</p>`,
				ALLOWED,
				words,
			).findings[0],
			/gives \{date\} the day "Amazon EBS", which is no day/,
		);
		assert.match(
			run(
				`<p data-label="a.checked" data-label-fill='${fill("a/b.json#none")}'>Checked</p>`,
				ALLOWED,
				words,
			).findings[0],
			/gives \{date\} the day of "a\/b\.json#none", which names no field/,
		);
		assert.match(
			run(
				'<p data-label="a.checked" data-label-fill=\'{"date":{"day":7}}\'>Checked 7</p>',
				ALLOWED,
				words,
			).findings[0],
			/a day that is neither a day nor a field/,
		);
	});

	it("counts a day the page computed in a fill apart, and none of a day of the data", () => {
		const words = {
			...context,
			word: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};
		assert.equal(
			run(
				'<p data-label="a.checked" data-label-fill=\'{"date":{"day":"2026-11-22"}}\'>Checked 22 Nov 2026</p>',
				ALLOWED,
				words,
			).counts["computed dates"],
			1,
		);
		assert.equal(
			run(
				`<p data-label="a.checked" data-label-fill='{"date":{"day":{"field":"${DAY_FIELD}"}}}'>Checked 30 Jun 2027</p>`,
				ALLOWED,
				words,
			).counts["computed dates"],
			0,
		);
	});

	it("holds a letter tile's letter that stands in no drawing", () => {
		assert.match(
			findingsOf('<span class="letter-tile" aria-hidden="true">D</span>')[0],
			/"D" lies in no element marked/,
		);
	});

	it("counts no computed date of a fill that is no object of values, or no JSON, and finds the fill", () => {
		const words = {
			...context,
			word: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};
		for (const fill of ["5", "not json"]) {
			const result = run(
				`<p data-label="a.checked" data-label-fill='${fill}'>Checked</p>`,
				ALLOWED,
				words,
			);
			assert.equal(result.counts["computed dates"], 0, fill);
			assert.equal(result.findings.length, 1, fill);
		}
	});

	it("finds a day of a fill that is null, as neither a day nor a field", () => {
		const words = {
			...context,
			word: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};
		assert.match(
			run(
				'<p data-label="a.checked" data-label-fill=\'{"date":{"day":null}}\'>Checked</p>',
				ALLOWED,
				words,
			).findings[0],
			/a day that is neither a day nor a field/,
		);
	});

	it("finds a fill whose value is null, a value that names no source", () => {
		assert.match(
			findingsOf(
				`<p data-field="a/b.json#ask" data-field-fill='{"kind":null,"name":{"field":"${NAME}"}}'>Which x is Amazon EBS?</p>`,
			)[0],
			/gives no source for \{kind\}/,
		);
	});

	it("passes a link whose text is the path of its own address, broken at its slashes by markup, and counts it a marked element", () => {
		const result = run(
			`<a data-address-path href="${ADDRESS}#billing"><span>docs.aws.amazon.com/<wbr>…/<wbr>features.html</span><svg viewBox="0 0 1 1"><path d="M0 0"/></svg></a>`,
		);
		assert.deepEqual(result.findings, []);
		assert.equal(result.counts["marked elements"], 1);
	});

	it("finds a marked link whose text is not the path of its own address, and passes the right one beside it", () => {
		const right = `<a data-address-path href="${ADDRESS}">${ADDRESS_PATH}</a>`;
		const findings = findingsOf(
			right +
				`<a data-address-path href="${ADDRESS}">/efs/latest/ug/other.html</a>`,
		);
		assert.equal(findings.length, 1);
		assert.match(
			findings[0],
			/<a> shows "\/efs\/latest\/ug\/other\.html" for the abbreviated address of its href, which is "docs\.aws\.amazon\.com\/…\/features\.html"/,
		);
	});

	it("finds a marked link whose text holds more than the path", () => {
		const findings = findingsOf(
			`<a data-address-path href="${ADDRESS}">${ADDRESS_PATH} <span>and more</span></a>`,
		);
		assert.equal(findings.length, 1);
		assert.match(findings[0], /for the abbreviated address of its href/);
	});

	it("finds the mark on an element with no href", () => {
		const findings = findingsOf(
			`<span data-address-path>${ADDRESS_PATH}</span>`,
		);
		assert.equal(findings.length, 1);
		assert.match(
			findings[0],
			/<span> carries data-address-path on an element with no href/,
		);
	});

	it("finds a marked link whose href is no web address", () => {
		const findings = findingsOf(
			`<a data-address-path href="../terms/index.html">/terms/index.html</a>`,
		);
		assert.equal(findings.length, 1);
		assert.match(
			findings[0],
			/href "\.\.\/terms\/index\.html" is no web address/,
		);
	});

	it("finds the path of an address written as text with no mark, though a marked link beside it passes", () => {
		const findings = findingsOf(
			`<a data-address-path href="${ADDRESS}">${ADDRESS_PATH}</a><a href="${ADDRESS}">${ADDRESS_PATH}</a>`,
		);
		assert.equal(findings.length, 1);
		assert.match(
			findings[0],
			/the text "docs\.aws\.amazon\.com\/…\/features\.html" lies in no element marked/,
		);
	});

	it("finds the path mark on an element that carries another source of its text", () => {
		const findings = findingsOf(
			`<a data-address-path data-label="a.kept" href="${ADDRESS}">Kept</a><time datetime="2026-11" data-address-path href="${ADDRESS}">${ADDRESS_PATH}</time>`,
		);
		assert.equal(findings.length, 2);
		assert.match(
			findings[0],
			/carries data-label and a derived text: one source a text/,
		);
		assert.match(findings[1], /carries two derived texts: one source a text/);
	});

	it("names an allowed row that no text of a held page used", () => {
		const used = run("<span>·</span>").used;
		assert.deepEqual(staleRows(ALLOWED, used), []);
		assert.deepEqual(
			staleRows(
				[...ALLOWED, { ...scope, element: "span", text: "—", why: "a dash" }],
				used,
			),
			['p.html: <span> uses no allowed text "—" (a dash)'],
		);
	});
});

describe("texts check", () => {
	after(removeTrees);

	it("N165 locates the trailing text outside the parent that owns the valid prefix", () => {
		const run = (markup) =>
			runCheck(
				"texts",
				treeWithRecords(
					markup,
					{ a: { b: "Title", full: "Title and details" } },
					{
						"scripts/check/texts/sites.json": ["cloudsoup"],
						"scripts/check/texts/allowed.json": [],
					},
				),
			);
		const planted = run(
			'<p><span data-label="a.b">Title</span> and details</p>',
		);
		assert.equal(planted.code, 1, planted.stderr);
		assert.match(
			planted.lines[0],
			/cloudsoup\/index\.html:1: the text "and details" lies in no element marked/,
		);
		assert.match(
			planted.last,
			/1 pages read, 0 parts read, 2 text nodes read, 1 marked elements read, 0 computed dates read, 1 finding$/,
		);
		const lawful = run(
			'<p data-label="a.full"><span>Title</span> and details</p>',
		);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.match(
			lawful.last,
			/1 pages read, 0 parts read, 2 text nodes read, 1 marked elements read, 0 computed dates read, 0 findings$/,
		);
	});

	it("is green with the list of held sites empty, says it held no site and has read its planted pages", () => {
		const result = runCheck("texts", makeTree());
		assert.equal(result.code, 0);
		assert.match(
			result.last,
			/^texts: \d+ planted pages read, 0 sites held, 0 pages read, 0 parts read, 0 text nodes read, 0 marked elements read, 0 computed dates read, 0 findings$/,
		);
	});

	it("reads a site by --dry and ends green where each text is marked and each field as the made site data holds it", () => {
		const pageText = `<html><body><h1 data-label="a.b">Title</h1><p data-field="${FIELD}">One is a store</p><i class="sep">·</i></body></html>`;
		const result = runCheck("texts", treeWithRecords(pageText), [
			"cloudsoup",
			"--dry",
		]);
		assert.equal(result.code, 0);
		assert.match(
			result.last,
			/^texts: \d+ planted pages read, 1 sites held, 1 pages read, 0 parts read, 3 text nodes read, 2 marked elements read, 0 computed dates read, 0 findings in cloudsoup$/,
		);
	});

	it("finds a fixture word in a built part and names each declared part missing from dist", () => {
		const files = ["rows", "absent"].map((name) => ({
			name,
			source: "input/" + name + ".js",
		}));
		const root = treeWithRecords('<b data-label="a.b">Title</b>', undefined, {
			"scripts/check/texts/sites.json": ["cloudsoup"],
			"scripts/check/texts/allowed.json": [],
			"src/cloudsoup/pages/config.mjs": {
				parts: { out: "cloudsoup/later", files },
			},
			"dist/cloudsoup/later/rows.js":
				'window.CTales.parts.register("rows", {cards:[{html:"<p>Fixture word</p>"}]});',
			"input/absent.js":
				'window.CTales.parts.register("absent", "<p>Source only</p>");',
		});
		const result = runCheck("texts", root);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some(
				(line) =>
					line.includes("later/rows.js") &&
					line.includes('the text "Fixture word" lies in no element marked'),
			),
		);
		assert.ok(
			result.lines.some(
				(line) => line.includes("NOREAD") && line.includes("later/absent.js"),
			),
		);
		assert.match(
			result.last,
			/1 pages read, 1 parts read, 2 text nodes read, .*2 findings$/,
		);
	});

	it("allows a separator in every record of its listed part and flags the same separator in another part", () => {
		const files = ["rows", "other"].map((name) => ({
			name,
			source: name + ".js",
		}));
		const separator = '<i class="sep">·</i>';
		const root = treeWithRecords('<b data-label="a.b">Title</b>', undefined, {
			"scripts/check/texts/sites.json": ["cloudsoup"],
			"scripts/check/texts/allowed.json": [
				{ ...soupRow, files: ["cloudsoup/later/rows.js"] },
			],
			"src/cloudsoup/pages/config.mjs": {
				parts: { out: "cloudsoup/later", files },
			},
			"dist/cloudsoup/later/rows.js": `window.CTales.parts.register("rows", ${JSON.stringify([separator, separator])});`,
			"dist/cloudsoup/later/other.js": `window.CTales.parts.register("other", ${JSON.stringify([separator])});`,
		});
		const result = runCheck("texts", root);
		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.some((line) =>
				line.includes(
					'later/other.js#0:1: the text "·" lies in no element marked',
				),
			),
		);
		assert.match(
			result.last,
			/1 pages read, 2 parts read, 4 text nodes read, 1 marked elements read, 0 computed dates read, 1 finding$/,
		);
	});

	it("reads Forest checkpoint-only parts and rejects broken positions and unmarked embedded text", () => {
		const fields = { game: ["collect"], phase: ["turn"], revision: [0] };
		const position = { game: 0, phase: 0, revision: 0 };
		const data = {
			"review-collect": { fields, positions: { first: position } },
			"review-flash": {
				fields,
				positions: { first: { ...position, revision: 1 } },
			},
			"review-ladder": { fields, positions: {} },
			"review-last-card": {
				fields,
				positions: { first: position },
				html: "<p>Stray word</p>",
			},
			table: {},
		};
		const files = Object.keys(data).map((name) => ({
			name,
			source: name + ".js",
		}));
		const root = makeTree({
			"src/cloudforest/pages/config.mjs": {
				parts: { out: "cloudforest/parts", files },
			},
			"dist/cloudforest/index.html": '<p data-label="a.b">Title</p>',
			"src/cloudforest/locales/a.json": { b: "Title" },
			"scripts/check/texts/allowed.json": [],
			...Object.fromEntries(
				Object.entries(data).map(([name, value]) => [
					"dist/cloudforest/parts/" + name + ".js",
					`window.CTales.parts.register(${JSON.stringify(name)}, ${JSON.stringify(value)});`,
				]),
			),
		});
		const result = runCheck("texts", root, ["cloudforest", "--dry"]);
		assert.equal(result.code, 1);
		for (const name of ["review-flash", "review-ladder", "table"]) {
			assert.ok(
				result.lines.some(
					(line) =>
						line.includes("NOREAD") && line.includes("/" + name + ".js"),
				),
			);
		}
		assert.ok(
			result.lines.some(
				(line) =>
					line.includes("review-last-card.js#html") &&
					line.includes("Stray word"),
			),
		);
		assert.match(
			result.last,
			/1 pages read, 2 parts read, 2 text nodes read, .*4 findings in cloudforest$/,
		);
	});

	it("judges the text rendered from the records inside a compressed question part", () => {
		const question = {
			id: "q",
			kind: "what",
			family: "decode",
			ask: "Fixture stem",
			choices: [],
			services: [],
			thread: [],
		};
		const content = gzipSync(
			JSON.stringify({
				id: "sample",
				areaName: { name: "Sample", field: "area" },
				groups: {},
				questions: [question],
				services: {},
			}),
		).toString("base64");
		const root = makeTree({
			"scripts/check/texts/sites.json": ["cloudballoon"],
			"scripts/check/texts/allowed.json": [],
			"src/cloudballoon/pages/config.mjs": {
				parts: {
					out: "cloudballoon/parts",
					files: [{ name: "sample", source: "sample.js" }],
				},
			},
			"src/cloudballoon/locales/kind.json": { what: "What" },
			"src/cloudballoon/locales/common.json": { newTab: "New tab" },
			"dist/cloudballoon/index.html": '<p data-label="kind.what">What</p>',
			"dist/cloudballoon/parts/sample.js": `window.CTales.parts.register("sample", "${content}");`,
		});
		const result = runCheck("texts", root);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some(
				(line) =>
					line.includes("parts/sample.js#q") &&
					line.includes('the text "Fixture stem" lies in no element marked'),
			),
		);
		assert.match(
			result.last,
			/1 pages read, 1 parts read, 2 text nodes read, .*1 finding$/,
		);
	});

	for (const [kind, valueKey, scope] of [
		["value", "text", "facts[id=object-size]"],
		["comparison cell", "text", "comparison.rows[0].cells[1]"],
		["figure", "value", "facts[id=request-size]"],
	]) {
		for (const [state, stored, shown, want] of [
			["matching", "For new objects", "For new objects", null],
			[
				"different",
				"For new objects",
				"For old objects",
				"differs from its field",
			],
			["missing", undefined, "For new objects", "names no field"],
		])
			it(`checks the ${state} condition of a ${kind} against its own record`, () => {
				const service = "cloudsoup/areas/storage.json#services[id=service-one]";
				const ref = `${service}.${scope}`;
				const record = {
					[valueKey]: { ref: ref + ".text", text: "1 GB" },
					condition: stored,
				};
				const pageText = `<p data-field="${ref}.condition">${shown}</p>`;
				const tree = treeWithRecords(pageText, undefined, {
					"scripts/check/texts/allowed.json": [],
					"scripts/check/pseudo-locale/sites.json": ["cloudsoup"],
					"scripts/check/pseudo-locale/allowed.json": [],
					"data/cloudsoup/cards/storage.json": [
						{ name: { ref: service + ".name", text: "One" }, record },
					],
					"src/shared/locales/fixture.json": { title: "Fixture" },
					"package.json": { version: "1.0.0" },
					LICENSE: "Code licence",
					"LICENSE-CONTENT": "Content licence",
					"scripts/build/build.mjs": `import { mkdirSync, writeFileSync } from 'node:fs';
          mkdirSync('dist/cloudsoup', { recursive: true });
          writeFileSync('dist/cloudsoup/index.html', ${JSON.stringify(pageText)});`,
				});
				const result = runCheck("texts", tree, ["cloudsoup", "--dry"]);
				assert.equal(result.code, want ? 1 : 0, result.lines.join("\n"));
				assert.match(
					result.last,
					want ? /1 finding in cloudsoup$/ : /0 findings in cloudsoup$/,
				);
				if (want)
					assert.ok(
						result.lines.some(
							(line) =>
								line.includes(ref + ".condition") && line.includes(want),
						),
						result.lines.join("\n"),
					);

				const pseudo = runCheck("pseudo-locale", tree, ["cloudsoup"]);
				assert.equal(pseudo.code, want ? 1 : 0, pseudo.lines.join("\n"));
				assert.match(
					pseudo.last,
					want ? /1 finding in cloudsoup$/ : /0 findings in cloudsoup$/,
				);
				if (want)
					assert.ok(
						pseudo.lines.some((line) => line.includes("<p> text")),
						pseudo.lines.join("\n"),
					);
			});
	}

	it("finds, through the site field records, a text that is not the field’s", () => {
		const pageText = `<html><body><p data-field="${FIELD}">Two is a queue</p></body></html>`;
		const result = runCheck("texts", treeWithRecords(pageText), [
			"cloudsoup",
			"--dry",
		]);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some(
				(line) =>
					line.includes(
						'shows "Two is a queue", which differs from its field',
					) && line.includes(FIELD),
			),
		);
	});

	it("finds, through the site’s own words, a word shown in another text than its key names", () => {
		const pageText =
			'<html><body><h1 data-label="a.b">Costs nothing</h1></body></html>';
		const result = runCheck("texts", treeWithRecords(pageText), [
			"cloudsoup",
			"--dry",
		]);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some((line) =>
				line.includes(
					'shows "Costs nothing" for the word a.b, which is "Title"',
				),
			),
		);
	});

	it("takes a word from the family where the site’s file of the same name lacks the key, and a key’s number as a position in a list", () => {
		const pageText =
			'<html><body><h1 data-label="a.b">Title</h1><p data-label="a.c">Family</p><p data-label="a.lines.1">Second</p><i class="sep">·</i></body></html>';
		const crossProductWords = {
			"src/shared/locales/a.json": { c: "Family", lines: ["First", "Second"] },
		};
		const result = runCheck(
			"texts",
			treeWithRecords(pageText, undefined, crossProductWords),
			["cloudsoup", "--dry"],
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
	});

	it("reads the allowed separators in the tree it checks: a row the tree keeps passes its text", () => {
		const pageText = `<html><body><h1 data-label="a.b">Title</h1><i>§</i></body></html>`;
		const own = runCheck(
			"texts",
			treeWithRecords(pageText, undefined, {
				"scripts/check/texts/allowed.json": [
					{ ...soupRow, element: "i", text: "§" },
				],
			}),
			["cloudsoup", "--dry"],
		);
		assert.equal(own.code, 0, own.lines.join("\n"));
		const real = runCheck("texts", treeWithRecords(pageText), [
			"cloudsoup",
			"--dry",
		]);
		assert.ok(
			real.lines.some((line) =>
				line.includes('the text "§" lies in no element marked'),
			),
		);
	});

	it("reports the exact file whose exception went unused when another file still uses the mark", () => {
		const body = '<h1 data-label="a.b">Title</h1>';
		const other = "cloudsoup/other/index.html";
		const result = runCheck(
			"texts",
			treeWithRecords(body + '<i class="sep">·</i>', undefined, {
				"scripts/check/texts/allowed.json": [
					{ ...soupRow, files: [...soupRow.files, other] },
				],
				[`dist/cloudsoup/${other}`]: body + "<p>·</p>",
			}),
			["cloudsoup", "--dry"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some((line) =>
				line.includes(`${other}: <i.sep> uses no allowed text "·"`),
			),
		);
		assert.ok(
			result.lines.some((line) =>
				line.includes(`${other}:1: the text "·" lies in no element`),
			),
		);
		assert.match(result.last, /2 findings in cloudsoup$/);
	});

	it("rejects a stray middle dot on a Forest page that also shows the dot from its locale", () => {
		const root = makeTree({
			"scripts/check/texts/allowed.json": [
				{
					site: "cloudforest",
					files: ["cloudforest/index.html"],
					element: "a.ft-maker",
					text: "⁠",
					why: "keeps the leaving mark beside its link",
				},
			],
			"src/cloudforest/pages/config.mjs": {},
			"src/cloudforest/locales/score.json": { between: " · " },
			"dist/cloudforest/index.html":
				'<body><span data-label="score.between"> · </span><i>·</i><a class="ft-maker">&#8288;</a></body>',
		});
		const result = runCheck("texts", root, ["cloudforest", "--dry"]);
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.match(
			result.lines[0],
			/cloudforest\/index\.html:1: the text "·" lies in no element marked/,
		);
		assert.match(
			result.last,
			/1 pages read, 0 parts read, 3 text nodes read, 1 marked elements read, 0 computed dates read, 1 finding in cloudforest$/,
		);
	});

	it("ends on its count line, red, where the tree it checks keeps no allowed separators", () => {
		const result = runCheck("texts", makeTree(), [], { defaults: false });
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"texts: scripts/check/texts/allowed.json: the list of allowed separators is missing",
			),
		);
		assert.equal(
			result.last,
			"texts: 0 lists of allowed separators read, 1 finding",
		);
	});

	it("holds the sites on the list the checked tree keeps, without --dry", () => {
		const pageText =
			'<html><body><h1 data-label="a.b">Costs nothing</h1></body></html>';
		const result = runCheck(
			"texts",
			treeWithRecords(pageText, undefined, {
				"scripts/check/texts/sites.json": ["cloudsoup"],
			}),
		);
		assert.equal(result.code, 1);
		assert.match(result.last, /1 sites held, 1 pages read/);
	});

	it("finds a site named that is no app, with or without --dry", () => {
		for (const args of [["cloudsop"], ["cloudsop", "--dry"]]) {
			const result = runCheck(
				"texts",
				makeTree({ "src/cloudsoup/x.mjs": "// x\n" }),
				args,
			);
			assert.equal(result.code, 1, args.join(" "));
			assert.ok(
				result.lines.includes(
					"texts: cloudsop: the site named is no app of the repository",
				),
				args.join(" "),
			);
		}
	});

	it("ends red, naming the reason, where a held site has no built page", () => {
		const result = runCheck(
			"texts",
			makeTree({
				"src/cloudsoup/x.mjs": "// x\n",
				"scripts/check/texts/allowed.json": [soupRow],
			}),
			["cloudsoup", "--dry"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"texts: read no pages: a held site has no built page (build the site)",
			),
		);
	});

	it("ends red where the pages of a held site hold no visible text", () => {
		const result = runCheck(
			"texts",
			makeTree({
				"dist/cloudsoup/index.html": "<html><body></body></html>",
				"scripts/check/texts/allowed.json": [soupRow],
			}),
			["cloudsoup", "--dry"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"texts: read no text nodes: the pages of a held site hold no visible text",
			),
		);
	});
});

it("refuses unknown sites and repeated separator locations before filtering scope", () => {
	for (const [rows, diagnostic] of [
		[[{ ...soupRow, site: "cloudsop" }], /row 1.*unknown site cloudsop/],
		[
			[soupRow, { ...soupRow, why: "Another reason" }],
			/row 2.*duplicate allowed separator/,
		],
	]) {
		const root = treeWithRecords('<p data-label="a.b">Title</p>', undefined, {
			"scripts/check/texts/allowed.json": rows,
		});
		const result = runCheck("texts", root, ["cloudsoup"]);
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.match(result.lines.join("\n"), diagnostic);
	}
});
