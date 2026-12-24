// Planted pages exercise the local text check against the records and locale words it receives.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import {
	resolveClockText,
	checkTextMarkings as judgePages,
	checkMarks,
	readStaleRows,
} from "../../../../check/texts/check-texts.mjs";

const SHOWS_FOR_THE_WORD_HOME_NO_QUESTIONS_PATTERN =
	/shows .* for the word home.noQuestions/;

const UNMARKED_BLOCK_STORAGE_TEXT_PATTERN =
	/^p\.html:1: the text "Block storage" lies in no element marked data-label, data-field, data-supplement$/;

const LOOSE_LIES_IN_NO_ELEMENT_PATTERN = /"loose" lies in no element/;

const REVEALED_BY_PRESS_LIES_IN_NO_ELEMENT_MARKED_PATTERN =
	/"Revealed by a press" lies in no element marked/;

const CHANGED_LOCALE_TEXT_PATTERN =
	/shows "Changed" for the word a\.kept, which is "Kept"/;

const WHICH_DIFFERS_FROM_ITS_FIELD_PATTERN = /which differs from its field/;

const FALSE_SOURCE_TEXT_PATTERN =
	/shows "Amazon S3 never stores objects", which differs from its field/;

const NAMES_NO_FIELD_NOT_IN_THE_MADE_DATA_PATTERN =
	/names no field: not in the made data/;

const NAMES_FIELD_THAT_HOLDS_NO_TEXT_PATTERN =
	/names a field that holds no text/;

const LABEL_AND_FIELD_CONFLICT_PATTERN =
	/carries data-label and data-field: one source a text/;

const CARRIES_DATA_FIELD_WITH_NO_VALUE_PATTERN =
	/carries data-field with no value/;

const MISREPRESENTED_WORD_TEXT_PATTERN =
	/shows "Costs nothing, used by 4 million teams" for the word a\.kept, which is "Kept"/;

const WHICH_IS_ONE_THING_OR_MANY_THINGS_PATTERN =
	/which is "One thing" or "Many things"/;

const UNKNOWN_LOCALE_LABEL_PATTERN =
	/data-label="a\.nothing" names no word of the site or the family/;

const NAMES_NO_WORD_OF_THE_SITE_OR_FAMILY_PATTERN =
	/names no word of the site or the family/;

const GROUPED_NUMBER_WITHOUT_FIELD_REFERENCE_PATTERN =
	/a grouped number without a field reference/;

const HOLDS_NO_NONNEGATIVE_WHOLE_NUMBER_PATTERN =
	/holds no nonnegative whole number/;

const EAST_NAMES_NO_FIELD_PATTERN = /East.*names no field/;

const PARTS_HOLDS_NO_TEXT_PATTERN = /parts.*holds no text/;

const FIELD_REFERENCE_PATTERN = /field reference/;

const SHOWS_1_251_CARDS_PATTERN = /shows "1,251 cards"/;

const SHOWS_1250_CARDS_PATTERN = /shows "1250 cards"/;

const NONNEGATIVE_WHOLE_NUMBER_PATTERN = /nonnegative whole number/;

const FOR_THE_WORD_LIST_PATTERN = /for the word a.list/;

const UNMARKED_SOUP_TEXT_PATTERN =
	/cloudsoup\/index\.html:1: the text "and details" lies in no element marked/;

const DIFFERS_WHICH_IS_PATTERN = /differs|which is/;

const COUNT_LABEL_WITHOUT_FILL_PATTERN =
	/with the placeholders \{count\} and carries no data-label-fill/;

const SHOWS_RESULT_STORE_AMAZON_EBS_PATTERN =
	/shows "Result: store Amazon EBS"/;

const PLACEHOLDER_PATTERN = /placeholder/;

const LITERAL_SLOT_FINDING_PATTERN = /literal/;

const MISSING_NAMES_NO_WORD_PATTERN = /a\.missing.*names no word/;

const ONE_SOURCE_PATTERN = /one source/;

const SHOWS_0_TOTAL_7_OF_PATTERN = /shows "0 total, 7 of 0"/;

const WHOLE_NUMBER_PATTERN = /whole number/;

const LIES_IN_NO_ELEMENT_PATTERN = /lies in no element/;

const DIFFERS_FROM_ITS_FIELD_PATTERN = /differs from its field/;

const LITERAL_SLOT_SOURCE_PATTERN =
	/gives the literal "service" for \{kind\}: a value names its source/;

const LITERAL_CARD_NAME_PATTERN =
	/gives the literal "Amazon Invented" for \{name\}/;

const NONNUMERIC_SLOT_VALUE_PATTERN =
	/gives the number 9000 for \{name\}; a bare number requires a numeric slot/;

const MISSING_DATA_FIELD_PATTERN =
	/gives \{name\} from "a\/b\.json#none", which names no field: not in the made data/;

const FIELD_WITHOUT_TEXT_PATTERN =
	/gives \{name\} from "a\/b\.json#parts", which holds no text/;

const UNKNOWN_SLOT_WORD_PATTERN =
	/gives \{name\} from the word a\.nothing, which names no word/;

const MISSING_SUPPLEMENT_FIELD_PATTERN =
	/gives \{name\} from "nothing", which names no field: not in the made supplements/;

const GIVES_NO_SOURCE_FOR_NAME_PATTERN = /gives no source for \{name\}/;

const TWO_FIELDS_WITHOUT_FILL_PATTERN =
	/with the placeholders \{kind\}, \{name\} and carries no data-field-fill/;

const GIVES_NO_VALUE_FOR_THE_PLACEHOLDER_NAME_PATTERN =
	/gives no value for the placeholder \{name\}/;

const GIVES_VALUE_FOR_WHICH_THE_TEMPLATE_DOES_NOT_HOLD_PATTERN =
	/gives a value for \{z\}, which the template does not hold/;

const NAME_FIELD_WITHOUT_FILL_PATTERN =
	/with the placeholders \{name\} and carries no data-field-fill/;

const DATA_FIELD_FILL_IS_NOT_JSON_PATTERN = /data-field-fill is not JSON/;

const DATA_FIELD_FILL_IS_NOT_AN_OBJECT_OF_VALUES_PATTERN =
	/data-field-fill is not an object of values/;

const NAMES_NO_FIELD_NOT_IN_THE_MADE_SUPPLEMENTS_PATTERN =
	/names no field: not in the made supplements/;

const HOLDS_AN_ENTITY_THE_READER_OF_PAGES_DOES_NOT_KNOW_PATTERN =
	/holds an entity the reader of the pages does not know/;

const INCOMPLETE_MONTH_LABEL_PATTERN =
	/shows "Mar" for the month 2027-03, written "Mar 2027"$/;

const SHOWS_MAR_FOR_THE_MONTH_2027_03_PATTERN =
	/shows "Mar" for the month 2027-03/;

const INCORRECT_DISPLAY_DAY_PATTERN =
	/shows "8 Dec 2026" for the day 2026-12-07, written "7 Dec 2026"$/;

const FOR_THE_MONTH_2026_11_PATTERN = /for the month 2026-11/;

const FOR_THE_YEAR_2027_PATTERN = /for the year 2027/;

const DATETIME_7_DEC_IS_NO_DAY_MONTH_OR_YEAR_PATTERN =
	/datetime="7 Dec" is no day, month or year/;

const IMPOSSIBLE_DAY_ATTRIBUTE_PATTERN =
	/datetime="2026-02-30" is no day, month or year/;

const UNMARKED_DAY_LABEL_PATTERN = /"7 Dec 2026" lies in no element marked/;

const FOR_COUNT_WHICH_IS_WHOLE_NUMBER_ALONE_PATTERN =
	/for a count, which is a whole number alone/;

const FOR_COUNT_PATTERN = /for a count/;

const CARRIES_DATA_COUNT_WITH_NO_VALUE_PATTERN =
	/carries data-count with no value/;

const NO_COLLECTION_FOR_DATA_COUNT_UNKNOWN_PATTERN =
	/no collection for data-count="unknown"/;

const ONE_SOURCE_TEXT_PATTERN = /one source a text/;

const SHOWS_CHECKED_23_NOV_2026_FOR_THE_WORD_PATTERN =
	/shows "Checked 23 Nov 2026" for the word a.checked/;

const GIVES_DATE_THE_DAY_SOON_WHICH_IS_NO_PATTERN =
	/gives \{date\} the day "soon", which is no day/;

const DB_LIES_IN_NO_ELEMENT_MARKED_PATTERN = /"DB" lies in no element marked/;

const UNMARKED_SHUTDOWN_LABEL_PATTERN =
	/"Shut down 2025" lies in no element marked/;

const LIES_IN_NO_ELEMENT_MARKED_PATTERN = /"D" lies in no element marked/;

const STORAGE_LIES_IN_NO_ELEMENT_MARKED_PATTERN =
	/"Storage" lies in no element marked/;

const WRONG_DATE_FIELD_VALUE_PATTERN =
	/datetime="2031-01-01" differs from its field a\/b\.json#ends: "2027-06-30"$/;

const SHOWS_1_JUL_2027_FOR_THE_DAY_06_30_PATTERN =
	/shows "1 Jul 2027" for the day 2027-06-30/;

const DATA_FIELD_JSON_NONE_NAMES_NO_PATTERN =
	/data-field="a\/b\.json#none" names no field/;

const THE_DAY_MUST_CARRY_DATA_FIELD_JSON_ENDS_ON_ITS_PATTERN =
	/the day must carry data-field="a\/b\.json#ends" on its time/;

const SHOWS_CHECKED_1_JAN_1999_FOR_THE_WORD_PATTERN =
	/shows "Checked 1 Jan 1999" for the word a\.checked/;

const GIVES_DATE_THE_DAY_AMAZON_EBS_WHICH_IS_NO_PATTERN =
	/gives \{date\} the day "Amazon EBS", which is no day/;

const GIVES_DATE_THE_DAY_OF_JSON_NONE_WHICH_NAMES_NO_PATTERN =
	/gives \{date\} the day of "a\/b\.json#none", which names no field/;

const DAY_THAT_IS_NEITHER_NOR_FIELD_PATTERN =
	/a day that is neither a day nor a field/;

const GIVES_NO_SOURCE_FOR_KIND_PATTERN = /gives no source for \{kind\}/;

const WRONG_FULL_LINK_PATTERN =
	/<a> shows "\/efs\/latest\/ug\/other\.html" for the full address of its href, which is "https:\/\/docs\.aws\.amazon\.com\/efs\/latest\/ug\/features\.html"/;

const FOR_THE_FULL_ADDRESS_OF_ITS_HREF_PATTERN =
	/for the full address of its href/;

const ADDRESS_PATH_ON_SPAN_PATTERN =
	/<span> carries data-address-path on an element with no href/;

const HREF_TERMS_INDEX_HTML_IS_NO_WEB_ADDRESS_PATTERN =
	/href "\.\.\/terms\/index\.html" is no web address/;

const UNMARKED_FULL_ADDRESS_PATTERN =
	/the text "https:\/\/docs\.aws\.amazon\.com\/efs\/latest\/u\.\.\." lies in no element marked/;

const LABEL_AND_DERIVED_TEXT_PATTERN =
	/carries data-label and a derived text: one source a text/;

const DERIVED_TEXT_CONFLICT_PATTERN =
	/carries two derived texts: one source a text/;

const FIELD =
	"cloudsoup/areas/storage.json#services[id=service-one].statements[id=definition-1].claim";

const SENTENCE = "a/b.json#sentence";

const NAME = "a/b.json#name";

const DAY_FIELD = "a/b.json#ends";

const RANGE_DASH = "⁠–⁠";

const scope = { site: "plant", file: "p.html" };

const TEXTS_WITH_DASH = [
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

const ADDRESS = "https://docs.aws.amazon.com/efs/latest/ug/features.html";

const ADDRESS_PATH = "https://docs.aws.amazon.com/efs/latest/ug/features.html";

const SUPPLEMENTS = { line: "An unofficial reference" };

const WORDS = {
	"a.kept": "Kept",
	"a.action": "Open the menu",
	"a.one": "One",
	"a.two": "Two",
	"a.never": "never",
	"a.service": "service",
	"a.count": "Size {count}",
	"a.thing": { one: "One thing", many: "{count} things" },
	"a.mixed": { one: "One thing", many: "Many things" },
};

const ALLOWED_ROWS = [
	{ ...scope, text: "·", element: "span", why: "a separator" },
];

const context = {
	resolve: (reference) =>
		reference in DATA
			? { found: true, value: DATA[reference] }
			: { found: false, why: "not in the made data" },
	readSupplement: (reference) =>
		reference in SUPPLEMENTS
			? { found: true, value: SUPPLEMENTS[reference] }
			: { found: false, why: "not in the made supplements" },
	readWord: (key) => WORDS[key],
};

const buildPage = (body) => ({
	path: "p.html",
	tree: parseHtml(
		`<html><head><title>T</title></head><body>${body}</body></html>`,
	),
});

const run = (body, allowed = ALLOWED_ROWS, used = context) =>
	judgePages({
		site: scope.site,
		pages: [buildPage(body)],
		context: used,
		allowed,
	});

const readFindings = (body, allowed) => run(body, allowed).findings;

for (const [value, problem] of [
	[
		{ number: { field: "record#absent" } },
		'data-label-fill gives {count} from "record#absent", which names no field: not in the made data',
	],
	[
		{ setting: "settings#count" },
		'data-label-fill gives {count} from "settings#count", which names no field: no setting reader',
	],
	[{ field: NAME }, "{count} must be a nonnegative whole number"],
]) {
	it(`reports when a numeric slot ${problem}`, () => {
		const fill = JSON.stringify({ count: value });
		assert.deepEqual(
			readFindings(
				`<p data-label="a.count" data-label-fill='${fill}'>Size 4</p>`,
			),
			[`p.html:1: <p> data-label="a.count": ${problem}`],
		);
	});
}

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("texts judge", () => {
	it("checks a clock reading against seconds supplied by a field or a setting", () => {
		const clockContext = {
			...context,
			readWord: (key) => (key === "timer.reading" ? "{clock}" : WORDS[key]),
		};
		const buildTimeMarkup = (valueDescription, shown) =>
			`<span data-label="timer.reading" data-label-fill='${JSON.stringify({ clock: valueDescription })}'>${shown}</span>`;

		assert.deepEqual(
			run(
				buildTimeMarkup({ clock: 120 }, "2:00") +
					buildTimeMarkup({ clock: { field: "a/b.json#size" } }, "0:04"),
				ALLOWED_ROWS,
				clockContext,
			).findings,
			[],
		);
		assert.equal(
			run(buildTimeMarkup({ clock: 120 }, "3:00"), ALLOWED_ROWS, clockContext)
				.findings.length,
			1,
		);
		assert.equal(
			run(buildTimeMarkup({ clock: -1 }, "0:01"), ALLOWED_ROWS, clockContext)
				.findings.length,
			1,
		);

		const readSetting = (key) => ({
			value: key === "quiz.time" ? 60 : undefined,
		});
		const resolveReading = (input) => {
			let text;

			assert.doesNotThrow(() => {
				text = resolveClockText(input, context.resolve, readSetting);
			});

			return text;
		};

		assert.equal(resolveReading({ setting: "quiz.time" }), "1:00");
		assert.equal(resolveReading(0), "0:00");
		for (const input of [
			null,
			0.5,
			{ setting: "missing" },
			{ setting: "quiz.time", field: "a/b.json#size" },
		]) {
			assert.equal(resolveReading(input), null);
		}
	});

	it("finds a visible text outside every marked element, with its line", () => {
		const findings = readFindings("<p>Block storage</p>");

		assert.equal(findings.length, 1);
		assert.match(findings[0], UNMARKED_BLOCK_STORAGE_TEXT_PATTERN);
	});

	it("quotes the first forty characters of a long unmarked text in its finding", () => {
		const findings = readFindings(
			"<p>1234567890123456789012345678901234567890X</p>",
		);

		assert.deepEqual(findings, [
			'p.html:1: the text "1234567890123456789012345678901234567890..." lies in no element marked data-label, data-field, data-supplement',
		]);
	});

	it("finds the text that follows a marked element and does not lie in it", () => {
		const findings = readFindings(
			'<div><b data-label="a.kept">Kept</b> loose</div>',
		);

		assert.equal(findings.length, 1);
		assert.match(findings[0], LOOSE_LIES_IN_NO_ELEMENT_PATTERN);
	});

	it("passes a text of an unmarked child of a marked element", () => {
		assert.deepEqual(
			readFindings('<p data-label="a.action">Open <span>the menu</span></p>'),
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
		const unmarked = readFindings(
			"<div hidden><p>Revealed by a press</p></div><dialog hidden><p>A dialog</p></dialog>",
		);

		assert.equal(unmarked.length, 2);
		assert.match(
			unmarked[0],
			REVEALED_BY_PRESS_LIES_IN_NO_ELEMENT_MARKED_PATTERN,
		);

		const marked = run(
			'<div hidden><p data-label="a.kept">Kept</p><p data-label="a.kept">Changed</p></div>',
		);

		assert.equal(marked.findings.length, 1);
		assert.match(marked.findings[0], CHANGED_LOCALE_TEXT_PATTERN);
		assert.equal(marked.counts["text nodes"], 2);
	});

	it("finds an unmarked letter set inside a drawing", () => {
		assert.equal(readFindings("<svg><text>S3</text></svg>").length, 1);
	});

	it("passes an allowed separator and finds one that is not allowed", () => {
		assert.deepEqual(readFindings("<span>·</span>"), []);
		assert.equal(readFindings("<span>•</span>").length, 1);
	});

	it("passes a field shown word for word, however the markup breaks it into lines and tags", () => {
		assert.deepEqual(
			readFindings(`<p data-field="${FIELD}">One\n  is <b>a</b> store</p>`),
			[],
		);
	});

	it("finds a text from another field, a letter off its field and a text cut short", () => {
		for (const shown of ["Two is a queue", "One is a Store", "One is"]) {
			const findings = readFindings(`<p data-field="${FIELD}">${shown}</p>`);
			assert.equal(findings.length, 1, shown);
			assert.match(findings[0], WHICH_DIFFERS_FROM_ITS_FIELD_PATTERN);
		}
	});

	it("compares a marked element by the whole text a reader sees, words added inside it by a marked child included", () => {
		const added = readFindings(
			`<p data-field="${SENTENCE}">Amazon S3 <span data-label="a.never">never</span> stores objects</p>`,
		);

		assert.equal(added.length, 1);
		assert.match(added[0], FALSE_SOURCE_TEXT_PATTERN);
	});

	it("compares the text with the entities decoded", () => {
		const result = judgePages({
			pages: [buildPage('<p data-field="f">A &amp; B</p>')],
			context: { resolve: () => ({ found: true, value: "A & B" }) },
		});

		assert.deepEqual(result.findings, []);
	});

	it("finds a mark that names no field, a field that holds no text, two marks on one element and a mark with no value", () => {
		assert.match(
			readFindings('<p data-field="a/b.json#none">x</p>')[0],
			NAMES_NO_FIELD_NOT_IN_THE_MADE_DATA_PATTERN,
		);
		assert.match(
			readFindings('<p data-field="a/b.json#parts">x</p>')[0],
			NAMES_FIELD_THAT_HOLDS_NO_TEXT_PATTERN,
		);
		assert.match(
			readFindings(
				`<p data-label="a.kept" data-field="${FIELD}">One is a store</p>`,
			)[0],
			LABEL_AND_FIELD_CONFLICT_PATTERN,
		);
		assert.match(
			readFindings('<p data-field="">x</p>')[0],
			CARRIES_DATA_FIELD_WITH_NO_VALUE_PATTERN,
		);
	});

	it("shows a word as the key names it, in either form of a plural word, and finds any other text", () => {
		assert.deepEqual(readFindings('<p data-label="a.kept">Kept</p>'), []);
		assert.deepEqual(
			readFindings(
				'<p data-label="a.mixed">One thing</p><p data-label="a.mixed">Many things</p>',
			),
			[],
		);

		const other = readFindings(
			'<p data-label="a.kept">Costs nothing, used by 4 million teams</p>',
		);

		assert.equal(other.length, 1);
		assert.match(other[0], MISREPRESENTED_WORD_TEXT_PATTERN);
		assert.match(
			readFindings('<p data-label="a.mixed">Some things</p>')[0],
			WHICH_IS_ONE_THING_OR_MANY_THINGS_PATTERN,
		);
	});

	it("finds a key that names no word, and a key that names a part of the words and no word", () => {
		assert.match(
			readFindings('<p data-label="a.nothing">x</p>')[0],
			UNKNOWN_LOCALE_LABEL_PATTERN,
		);
		assert.match(
			readFindings('<p data-label="a">x</p>')[0],
			NAMES_NO_WORD_OF_THE_SITE_OR_FAMILY_PATTERN,
		);
		for (const word of [null, 3, { one: "One" }, { many: "Many" }]) {
			assert.deepEqual(
				run('<p data-label="bad">x</p>', ALLOWED_ROWS, {
					...context,
					readWord: (key) => (key === "bad" ? word : WORDS[key]),
				}).findings,
				[
					'p.html:1: <p> data-label="bad" names no word of the site or the family',
				],
			);
		}
	});

	it("counts hidden bowl initials as decoration only when they are separate single letters", () => {
		const buildBowlMarkup = (
			group,
			text,
			options = 'class="bowl" aria-hidden="true"',
		) => `<svg ${options}><g class="${group}"><text>${text}</text></g></svg>`;

		assert.deepEqual(readFindings(buildBowlMarkup("bowl-letter", "A")), []);
		for (const drawing of [
			buildBowlMarkup("other", "A"),
			buildBowlMarkup("bowl-letter", "A", 'class="bowl" aria-hidden="false"'),
			buildBowlMarkup("bowl-letter", "A", 'aria-hidden="true"'),
			buildBowlMarkup("bowl-letter", "A<tspan></tspan>"),
		])
			assert.deepEqual(readFindings(drawing), [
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

		assert.deepEqual(readFindings(count(2)), []);
		assert.deepEqual(readFindings(count(3)), [
			`p.html:1: <span> counts 2 for "AWS's texts of the section", shows 3`,
		]);
	});

	it("binds separator allowances only to their site and declared page, including its fragment", () => {
		const row = { ...scope, text: "·", element: "i", why: "A separator" };
		const check = (product, path) =>
			judgePages({
				site: product,
				pages: [{ ...buildPage("<i>·</i>"), path }],
				context,
				allowed: [row],
			});

		assert.deepEqual(check(scope.site, scope.file).findings, []);
		assert.deepEqual(check(scope.site, `${scope.file}#part`).findings, []);
		for (const [product, path] of [
			["other", scope.file],
			[scope.site, `${scope.file}.old`],
		]) {
			assert.deepEqual(check(product, path).findings, [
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
				ALLOWED_ROWS,
				count,
			).findings;

		assert.deepEqual(check({ field: "zero" }), []);
		assert.match(
			check({ field: "zero", extra: true })[0],
			GROUPED_NUMBER_WITHOUT_FIELD_REFERENCE_PATTERN,
		);
		for (const field of ["negative", "decimal"]) {
			assert.match(
				check({ field })[0],
				HOLDS_NO_NONNEGATIVE_WHOLE_NUMBER_PATTERN,
			);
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
			readWord: (key) =>
				key === "home.noQuestions" ? "No questions on {areas}." : undefined,
			resolve: (reference) =>
				Object.hasOwn(names, reference)
					? { found: true, value: names[reference] }
					: context.resolve(reference),
		};
		const readStorageFindings = (references, shown) => {
			const fill = JSON.stringify({ areas: { disjunction: references } });

			return run(
				`<p data-label="home.noQuestions" data-label-fill='${fill}'>No questions on ${shown}.</p>`,
				ALLOWED_ROWS,
				areas,
			).findings;
		};

		assert.deepEqual(readStorageFindings(fields.slice(0, 1), "West"), []);
		assert.deepEqual(
			readStorageFindings(fields.slice(0, 2), "West or East"),
			[],
		);
		assert.deepEqual(readStorageFindings(fields, "West, East or North"), []);
		for (const wrong of [
			"West, South or North",
			"East, West or North",
			"West, East, or North",
		]) {
			assert.match(
				readStorageFindings(fields, wrong)[0],
				SHOWS_FOR_THE_WORD_HOME_NO_QUESTIONS_PATTERN,
			);
		}
		assert.match(
			readStorageFindings([fields[0], "East"], "West or East")[0],
			EAST_NAMES_NO_FIELD_PATTERN,
		);
		assert.match(
			readStorageFindings([fields[0], "a/b.json#parts"], "West or x")[0],
			PARTS_HOLDS_NO_TEXT_PATTERN,
		);
		for (const invalid of [[], null, fields[0], [null]]) {
			assert.match(
				readStorageFindings(invalid, "")[0],
				FIELD_REFERENCE_PATTERN,
			);
		}
	});

	it("checks a grouped count against the referenced whole number", () => {
		const field = "a/b.json#count";
		const count = {
			...context,
			readWord: (key) => (key === "a.count" ? "{n} cards" : undefined),
			resolve: (reference) =>
				reference === field
					? { found: true, value: 1250 }
					: context.resolve(reference),
		};
		const readChoiceFindings = (reference, shown) =>
			run(
				'<p data-label="a.count" data-label-fill=\'' +
					JSON.stringify({ n: { number: { field: reference } } }) +
					"'>" +
					shown +
					" cards</p>",
				ALLOWED_ROWS,
				count,
			).findings;

		assert.deepEqual(readChoiceFindings(field, "1,250"), []);
		assert.match(
			readChoiceFindings(field, "1,251")[0],
			SHOWS_1_251_CARDS_PATTERN,
		);
		assert.match(
			readChoiceFindings(field, "1250")[0],
			SHOWS_1250_CARDS_PATTERN,
		);
		assert.match(
			readChoiceFindings(NAME, "1,250")[0],
			NONNEGATIVE_WHOLE_NUMBER_PATTERN,
		);
	});

	it("counts a comma separating marked list values and keeps checking the enclosing sentence", () => {
		const references = [FIELD, NAME, SENTENCE];
		const fill = JSON.stringify({ areas: { disjunction: references } });
		const fields = references.map(
			(reference) =>
				`<span data-field="${reference}">${DATA[reference]}</span>`,
		);
		const words = {
			...context,
			readWord: (key) => (key === "a.list" ? "Try {areas}." : WORDS[key]),
		};
		const commaPlacements = [
			{ ...scope, element: "p", text: ",", why: "separates the list items" },
		];
		const list = (separator) =>
			run(
				`<p data-label="a.list" data-label-fill='${fill}'>Try ${fields[0]}${separator} ${fields[1]} or ${fields[2]}.</p>`,
				commaPlacements,
				words,
			);
		const correct = list(",");

		assert.deepEqual(correct.findings, []);
		assert.deepEqual([...correct.used], commaPlacements);
		assert.match(list(";").findings[0], FOR_THE_WORD_LIST_PATTERN);

		const punctuationWord = run(
			'<p data-label="a.comma">,</p>',
			commaPlacements,
			{
				...context,
				readWord: (key) => (key === "a.comma" ? "," : WORDS[key]),
			},
		);

		assert.deepEqual([...punctuationWord.used], []);

		const oneField = run(
			`<p data-label="a.sentence">Try ${fields[0]},<span> then stop.</span></p>`,
			commaPlacements,
			{
				...context,
				readWord: (key) =>
					key === "a.sentence" ? "Try One is a store, then stop." : WORDS[key],
			},
		);

		assert.deepEqual(oneField.findings, []);
		assert.deepEqual([...oneField.used], []);
	});

	it("checks a word with placeholders as the word with its values put in", () => {
		assert.deepEqual(
			readFindings(
				'<p data-label="a.count" data-label-fill=\'{"count":4}\'>Size 4</p>',
			),
			[],
		);
		assert.match(
			readFindings(
				'<p data-label="a.count" data-label-fill=\'{"count":4}\'>Size 5</p>',
			)[0],
			DIFFERS_WHICH_IS_PATTERN,
		);
		assert.match(
			readFindings('<p data-label="a.count">Size 4</p>')[0],
			COUNT_LABEL_WITHOUT_FILL_PATTERN,
		);
		assert.deepEqual(
			readFindings(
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
		const words = { ...context, readWord: (key) => entries[key] };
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
			FOR_THE_WORD_LIST_PATTERN,
		);
	});

	it("checks only selected marked elements", () => {
		const html =
			'<p data-label="a.kept">Kept</p>\n<span data-label="a.kept">Wrong</span>';
		const check = (select) =>
			checkMarks({ page: buildPage(html), context, select });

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
			checkMarks({ page: buildPage(body), context, separators: [row] });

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
		const check = (sourceLine, seen) =>
			run(
				`<p data-label="a.outer" data-label-fill='${JSON.stringify({ line: sourceLine })}'>Result: ${seen}</p>`,
				[],
				{ ...context, readWord: (key) => words[key] },
			).findings;
		const line = {
			label: "a.line",
			fill: { kind: { label: "a.service" }, name: { field: NAME } },
		};

		assert.deepEqual(check(line, "service Amazon EBS"), []);
		assert.match(
			check(line, "store Amazon EBS")[0],
			SHOWS_RESULT_STORE_AMAZON_EBS_PATTERN,
		);
		assert.match(
			check({ label: "a.line" }, "{kind} {name}")[0],
			PLACEHOLDER_PATTERN,
		);
		assert.match(
			check(
				{ ...line, fill: { ...line.fill, name: "Amazon EBS" } },
				"service Amazon EBS",
			)[0],
			LITERAL_SLOT_FINDING_PATTERN,
		);
		assert.match(
			check(
				{ ...line, fill: { ...line.fill, kind: { label: "a.missing" } } },
				"service Amazon EBS",
			)[0],
			MISSING_NAMES_NO_WORD_PATTERN,
		);
		assert.match(
			check({ ...line, field: NAME }, "service Amazon EBS")[0],
			ONE_SOURCE_PATTERN,
		);

		const nested = { label: "a.outer", fill: { line } };

		assert.deepEqual(check(nested, "Result: service Amazon EBS"), []);
	});

	it("checks each numeric locale slot by name even when the locale reorders or repeats it", () => {
		const calculateScore = (node, minimum, seen) =>
			run(
				`<p data-label="a.score" data-label-fill='${JSON.stringify({ n: node, m: minimum })}'>${seen}</p>`,
				[],
				{ ...context, readWord: () => "{m} total, {n} of {m}" },
			).findings;

		assert.deepEqual(calculateScore(0, 7, "7 total, 0 of 7"), []);
		assert.match(
			calculateScore(0, 7, "0 total, 7 of 0")[0],
			SHOWS_0_TOTAL_7_OF_PATTERN,
		);
		for (const invalid of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
			assert.match(
				calculateScore(2, invalid, `${invalid} total, 2 of ${invalid}`)[0],
				WHOLE_NUMBER_PATTERN,
			);
		}
	});

	it("excuses a range dash only between months in its named element, file and site", () => {
		const row = {
			site: "sunset",
			file: "p.html",
			element: "span.entry-group-when",
			between: "time",
			text: RANGE_DASH,
			why: "a month range",
		};
		const start = '<time datetime="2027-03">Mar 2027</time>',
			end = '<time datetime="2027-04">Apr 2027</time>';
		const range = `${start}${RANGE_DASH}${end}`;
		const check = (body, file = row.file, product = row.site) =>
			judgePages({
				site: product,
				pages: [{ ...buildPage(body), path: file }],
				context,
				allowed: [row],
			});
		const right = `<span class="entry-group-when">${range}</span>`;

		assert.deepEqual(check(right).findings, []);
		for (const wrong of [
			`<p>${range}</p>`,
			`<p class="entry-group-when">${range}</p>`,
			`<span class="entry-group-when">${RANGE_DASH}</span>`,
			`<span class="entry-group-when">${start}${RANGE_DASH}<time datetime="2027">2027</time></span>`,
		]) {
			assert.match(
				check(right + wrong).findings[0],
				LIES_IN_NO_ELEMENT_PATTERN,
			);
		}
		assert.match(
			check(right, "other/p.html").findings[0],
			LIES_IN_NO_ELEMENT_PATTERN,
		);
		assert.match(
			check(right, row.file, "other").findings[0],
			LIES_IN_NO_ELEMENT_PATTERN,
		);

		const unused = { ...row, element: "span.cell-when" };

		assert.deepEqual(readStaleRows([row, unused], check(right).used), [
			`p.html: <span.cell-when> uses no allowed text "${RANGE_DASH}" (a month range)`,
		]);
	});

	it("checks a template as its field with its values put in, each value taken from its source", () => {
		const fill =
			'{"kind":{"label":"a.service"},"name":{"field":"a/b.json#name"}}';

		assert.deepEqual(
			readFindings(
				`<p data-field="a/b.json#ask" data-field-fill='${fill}'>Which service is Amazon EBS?</p>`,
			),
			[],
		);
		assert.match(
			readFindings(
				`<p data-field="a/b.json#ask" data-field-fill='${fill}'>Which service is Amazon EFS?</p>`,
			)[0],
			DIFFERS_FROM_ITS_FIELD_PATTERN,
		);
	});

	it("finds a value of a fill that is a literal text, however right it looks, or a number for a slot that is no count", () => {
		const literal = readFindings(
			'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":"service","name":"Amazon EBS"}\'>Which service is Amazon EBS?</p>',
		);

		assert.equal(literal.length, 1);
		assert.match(literal[0], LITERAL_SLOT_SOURCE_PATTERN);

		const invented = readFindings(
			'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":{"label":"a.service"},"name":"Amazon Invented"}\'>Which service is Amazon Invented?</p>',
		);

		assert.match(invented[0], LITERAL_CARD_NAME_PATTERN);

		const number = readFindings(
			'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":{"label":"a.service"},"name":9000}\'>Which service is 9000?</p>',
		);

		assert.match(number[0], NONNUMERIC_SLOT_VALUE_PATTERN);
	});

	it("takes a number for {count}, and shows a field that holds a number as it stands", () => {
		const counted = {
			resolve: () => ({ found: true, value: "{count} services" }),
			readWord: () => {
				// This fixture supplies no locale words.
			},
		};

		assert.deepEqual(
			judgePages({
				pages: [
					buildPage(
						'<p data-field="f" data-field-fill=\'{"count":9000}\'>9000 services</p>',
					),
				],
				context: counted,
			}).findings,
			[],
		);
		assert.deepEqual(readFindings('<p data-field="a/b.json#size">4</p>'), []);
	});

	it("finds a value whose source names no field, holds no text or names no word", () => {
		const buildWrongVerdictMarkup = (valueDescription) =>
			readFindings(
				`<p data-field="a/b.json#ask" data-field-fill='{"kind":{"label":"a.service"},"name":${valueDescription}}'>x</p>`,
			)[0];

		assert.match(
			buildWrongVerdictMarkup('{"field":"a/b.json#none"}'),
			MISSING_DATA_FIELD_PATTERN,
		);
		assert.match(
			buildWrongVerdictMarkup('{"field":"a/b.json#parts"}'),
			FIELD_WITHOUT_TEXT_PATTERN,
		);
		assert.match(
			buildWrongVerdictMarkup('{"label":"a.nothing"}'),
			UNKNOWN_SLOT_WORD_PATTERN,
		);
		assert.match(
			buildWrongVerdictMarkup('{"supplement":"nothing"}'),
			MISSING_SUPPLEMENT_FIELD_PATTERN,
		);
		assert.match(
			buildWrongVerdictMarkup('{"unknown":"x"}'),
			GIVES_NO_SOURCE_FOR_NAME_PATTERN,
		);
	});

	it("finds a template shown with no fill, a value missing from the fill and a value the template has no place for", () => {
		assert.match(
			readFindings(
				'<p data-field="a/b.json#ask">Which {kind} is {name}?</p>',
			)[0],
			TWO_FIELDS_WITHOUT_FILL_PATTERN,
		);
		assert.match(
			readFindings(
				'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":{"label":"a.service"}}\'>Which service is {name}?</p>',
			)[0],
			GIVES_NO_VALUE_FOR_THE_PLACEHOLDER_NAME_PATTERN,
		);
		assert.match(
			readFindings(
				'<p data-field="a/b.json#ask" data-field-fill=\'{"kind":{"label":"a.service"},"name":{"field":"a/b.json#name"},"z":1}\'>Which service is Amazon EBS?</p>',
			)[0],
			GIVES_VALUE_FOR_WHICH_THE_TEMPLATE_DOES_NOT_HOLD_PATTERN,
		);
	});

	it("finds a template with one placeholder shown with no fill, and a fill that is no object of values", () => {
		const single = {
			resolve: () => ({ found: true, value: "Which is {name}?" }),
			readWord: () => {
				// This fixture supplies no locale words.
			},
		};
		const one = judgePages({
			pages: [buildPage('<p data-field="f">Which is {name}?</p>')],
			context: single,
		});

		assert.match(one.findings[0], NAME_FIELD_WITHOUT_FILL_PATTERN);
		for (const fill of ["null", '"text"', "[1]", "not json"]) {
			const result = judgePages({
				pages: [buildPage(`<p data-field="f" data-field-fill='${fill}'>x</p>`)],
				context: single,
			});
			assert.match(
				result.findings[0],
				fill === "not json"
					? new RegExp(DATA_FIELD_FILL_IS_NOT_JSON_PATTERN)
					: new RegExp(DATA_FIELD_FILL_IS_NOT_AN_OBJECT_OF_VALUES_PATTERN),
				fill,
			);
		}
	});

	it("holds a text of a supplement to its supplement, and finds one that is not there", () => {
		assert.deepEqual(
			readFindings('<p data-supplement="line">An unofficial reference</p>'),
			[],
		);
		assert.match(
			readFindings('<p data-supplement="line">An official reference</p>')[0],
			DIFFERS_FROM_ITS_FIELD_PATTERN,
		);
		assert.match(
			readFindings('<p data-supplement="nothing">x</p>')[0],
			NAMES_NO_FIELD_NOT_IN_THE_MADE_SUPPLEMENTS_PATTERN,
		);
	});

	it("finds an entity the reader of the pages does not know", () => {
		assert.match(
			readFindings('<p data-label="a.kept">Kept &bogus; b</p>')[0],
			HOLDS_AN_ENTITY_THE_READER_OF_PAGES_DOES_NOT_KNOW_PATTERN,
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
			readFindings(
				`<p><time datetime="2026-12-07" data-now>7 Dec 2026</time> <time datetime="2026-11">Nov 2026</time> <time datetime="2027">2027</time> <time datetime="2027-03">Mar</time>${RANGE_DASH}<time datetime="2027-07">Jul 2027</time></p>`,
				TEXTS_WITH_DASH,
			),
			[],
		);
		assert.match(
			readFindings(
				'<p><time datetime="2027-03">Mar</time></p>',
				TEXTS_WITH_DASH,
			)[0],
			INCOMPLETE_MONTH_LABEL_PATTERN,
		);
		assert.match(
			readFindings(
				'<p><time datetime="2027-03">Mar</time>·<time datetime="2027-07">Jul 2027</time></p>',
				TEXTS_WITH_DASH,
			)[0],
			SHOWS_MAR_FOR_THE_MONTH_2027_03_PATTERN,
		);
		assert.match(
			readFindings('<time datetime="2026-12-07" data-now>8 Dec 2026</time>')[0],
			INCORRECT_DISPLAY_DAY_PATTERN,
		);
		assert.match(
			readFindings('<time datetime="2026-11">Nov 2027</time>')[0],
			FOR_THE_MONTH_2026_11_PATTERN,
		);
		assert.match(
			readFindings('<time datetime="2027">2026</time>')[0],
			FOR_THE_YEAR_2027_PATTERN,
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
		const own = { ...context, readWord: (key) => months[key] ?? WORDS[key] };

		assert.deepEqual(
			run(
				'<time datetime="2026-12-07" data-now>7 M12 2026</time>',
				ALLOWED_ROWS,
				own,
			).findings,
			[],
		);
		assert.equal(
			run(
				'<time datetime="2026-12-07" data-now>7 Dec 2026</time>',
				ALLOWED_ROWS,
				own,
			).findings.length,
			1,
		);
	});

	it("finds a datetime of no day, month or year, a day the calendar lacks, and a <time> with no datetime", () => {
		assert.match(
			readFindings('<time datetime="7 Dec">7 Dec</time>')[0],
			DATETIME_7_DEC_IS_NO_DAY_MONTH_OR_YEAR_PATTERN,
		);
		assert.match(
			readFindings('<time datetime="2026-02-30">30 Feb 2026</time>')[0],
			IMPOSSIBLE_DAY_ATTRIBUTE_PATTERN,
		);
		assert.match(
			readFindings("<time>7 Dec 2026</time>")[0],
			UNMARKED_DAY_LABEL_PATTERN,
		);
	});

	it("passes a count of digits alone, and finds other text and a count that names nothing it counts", () => {
		assert.deepEqual(
			readFindings(
				'<section><span data-count="rows">1</span><div class="row"></div></section>',
			),
			[],
		);
		assert.match(
			readFindings('<span data-count="rows">17 rows</span>')[0],
			FOR_COUNT_WHICH_IS_WHOLE_NUMBER_ALONE_PATTERN,
		);
		assert.match(
			readFindings('<span data-count="rows">-1</span>')[0],
			FOR_COUNT_PATTERN,
		);
		assert.match(
			readFindings('<span data-count="">17</span>')[0],
			CARRIES_DATA_COUNT_WITH_NO_VALUE_PATTERN,
		);
	});

	it("reads a datetime only on a <time>: a count that carries one is judged as a count", () => {
		assert.deepEqual(
			readFindings(
				'<section><span data-count="rows" datetime="2026">0</span></section>',
			),
			[],
		);
	});

	for (const [kind, markup] of [
		["gone", '<section id="shut-down"><p class="row"></p></section>{count}'],
		[
			"ending",
			'<section id="first"><p class="row"></p></section><div class="cell" data-group="first">{count}</div>',
		],
		[
			"terms of the area",
			'<section class="result-area"><p class="term"></p>{count}</section>',
		],
	]) {
		it(`counts the collection for ${kind}`, () => {
			const read = (count) =>
				readFindings(
					markup.replace(
						"{count}",
						`<span data-count="${kind}">${count}</span>`,
					),
				);
			assert.deepEqual(read(1), []);
			assert.equal(read(2).length, 1);
			assert.ok(read(2)[0].includes(`counts 1 for "${kind}", shows 2`));
		});
	}

	it("names a count with no collection", () => {
		const findings = readFindings('<span data-count="unknown">2</span>');
		assert.equal(findings.length, 1);
		assert.match(findings[0], NO_COLLECTION_FOR_DATA_COUNT_UNKNOWN_PATTERN);
	});

	it("finds a derived text that carries a mark as well", () => {
		assert.match(
			readFindings('<span data-count="rows" data-label="a.one">1</span>')[0],
			ONE_SOURCE_TEXT_PATTERN,
		);
	});

	it("fills a word with a day as the page writes it, and finds a day written otherwise or a value that is no day", () => {
		const words = {
			...context,
			readWord: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};
		const fill = '{"date":{"day":"2026-11-22"}}';

		assert.deepEqual(
			run(
				`<p data-label="a.checked" data-label-fill='${fill}'>Checked <time datetime="2026-11-22" data-now>22 Nov 2026</time></p>`,
				ALLOWED_ROWS,
				words,
			).findings,
			[],
		);
		assert.match(
			run(
				`<p data-label="a.checked" data-label-fill='${fill}'>Checked 23 Nov 2026</p>`,
				ALLOWED_ROWS,
				words,
			).findings[0],
			SHOWS_CHECKED_23_NOV_2026_FOR_THE_WORD_PATTERN,
		);
		assert.match(
			run(
				'<p data-label="a.checked" data-label-fill=\'{"date":{"day":"soon"}}\'>Checked soon</p>',
				ALLOWED_ROWS,
				words,
			).findings[0],
			GIVES_DATE_THE_DAY_SOON_WHICH_IS_NO_PATTERN,
		);
	});

	it("reads no letter of a letter tile hidden from a screen reader, and holds any other text of a drawing or a hidden element", () => {
		assert.deepEqual(
			readFindings(
				'<span class="row-icon letter-tile" aria-hidden="true"><svg viewBox="0 0 24 24"><text>D</text></svg></span>',
			),
			[],
		);
		assert.match(
			readFindings(
				'<span class="letter-tile" aria-hidden="true"><svg viewBox="0 0 24 24"><text>DB</text></svg></span>',
			)[0],
			DB_LIES_IN_NO_ELEMENT_MARKED_PATTERN,
		);
		assert.match(
			readFindings(
				'<span aria-hidden="true"><svg viewBox="0 0 24 24"><text>Shut down 2025</text></svg></span>',
			)[0],
			UNMARKED_SHUTDOWN_LABEL_PATTERN,
		);
		assert.match(
			readFindings(
				'<span class="letter-tile"><svg viewBox="0 0 24 24"><text>D</text></svg></span>',
			)[0],
			LIES_IN_NO_ELEMENT_MARKED_PATTERN,
		);
		assert.match(
			readFindings('<svg viewBox="0 0 24 24"><text>D</text></svg>')[0],
			LIES_IN_NO_ELEMENT_MARKED_PATTERN,
		);
		assert.match(
			readFindings('<span aria-hidden="true">Storage</span>')[0],
			STORAGE_LIES_IN_NO_ELEMENT_MARKED_PATTERN,
		);
	});

	it("holds a day of the data to its field: its datetime the field's value, its text the day written", () => {
		assert.deepEqual(
			readFindings(
				`<time datetime="2027-06-30" data-field="${DAY_FIELD}">30 Jun 2027</time>`,
			),
			[],
		);
		assert.match(
			readFindings(
				`<time datetime="2031-01-01" data-field="${DAY_FIELD}">1 Jan 2031</time>`,
			)[0],
			WRONG_DATE_FIELD_VALUE_PATTERN,
		);
		assert.match(
			readFindings(
				`<time datetime="2027-06-30" data-field="${DAY_FIELD}">1 Jul 2027</time>`,
			)[0],
			SHOWS_1_JUL_2027_FOR_THE_DAY_06_30_PATTERN,
		);
		assert.match(
			readFindings(
				'<time datetime="2027-06-30" data-field="a/b.json#none">30 Jun 2027</time>',
			)[0],
			DATA_FIELD_JSON_NONE_NAMES_NO_PATTERN,
		);
		assert.match(
			readFindings(
				`<time datetime="2027-06-30" data-field="${DAY_FIELD}" data-label="a.one">30 Jun 2027</time>`,
			)[0],
			ONE_SOURCE_TEXT_PATTERN,
		);
	});

	it("fills a word with a day of the data by its field, and finds a day the field does not hold or a field that is no day", () => {
		const words = {
			...context,
			readWord: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};
		const buildDateFill = (reference) =>
			`{"date":{"day":{"field":"${reference}"}}}`;

		assert.deepEqual(
			run(
				`<p data-label="a.checked" data-label-fill='${buildDateFill(DAY_FIELD)}'>Checked <time datetime="2027-06-30" data-field="${DAY_FIELD}">30 Jun 2027</time></p>`,
				ALLOWED_ROWS,
				words,
			).findings,
			[],
		);

		const markedSpan = `<p data-label="a.checked" data-label-fill='${buildDateFill(DAY_FIELD)}'>Checked <span data-field="${DAY_FIELD}">30 Jun 2027</span></p>`;

		assert.match(
			run(markedSpan, ALLOWED_ROWS, words).findings[0],
			THE_DAY_MUST_CARRY_DATA_FIELD_JSON_ENDS_ON_ITS_PATTERN,
		);
		assert.match(
			run(
				`<p data-label="a.checked" data-label-fill='${buildDateFill(DAY_FIELD)}'>Checked <time datetime="1999-01-01" data-now>1 Jan 1999</time></p>`,
				ALLOWED_ROWS,
				words,
			).findings[0],
			SHOWS_CHECKED_1_JAN_1999_FOR_THE_WORD_PATTERN,
		);
		assert.match(
			run(
				`<p data-label="a.checked" data-label-fill='${buildDateFill(NAME)}'>Checked Amazon EBS</p>`,
				ALLOWED_ROWS,
				words,
			).findings[0],
			GIVES_DATE_THE_DAY_AMAZON_EBS_WHICH_IS_NO_PATTERN,
		);
		assert.match(
			run(
				`<p data-label="a.checked" data-label-fill='${buildDateFill("a/b.json#none")}'>Checked</p>`,
				ALLOWED_ROWS,
				words,
			).findings[0],
			GIVES_DATE_THE_DAY_OF_JSON_NONE_WHICH_NAMES_NO_PATTERN,
		);
		assert.match(
			run(
				'<p data-label="a.checked" data-label-fill=\'{"date":{"day":7}}\'>Checked 7</p>',
				ALLOWED_ROWS,
				words,
			).findings[0],
			DAY_THAT_IS_NEITHER_NOR_FIELD_PATTERN,
		);
	});

	it("counts a day the page computed in a fill apart, and none of a day of the data", () => {
		const words = {
			...context,
			readWord: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};

		assert.equal(
			run(
				'<p data-label="a.checked" data-label-fill=\'{"date":{"day":"2026-11-22"}}\'>Checked 22 Nov 2026</p>',
				ALLOWED_ROWS,
				words,
			).counts["computed dates"],
			1,
		);
		assert.equal(
			run(
				`<p data-label="a.checked" data-label-fill='{"date":{"day":{"field":"${DAY_FIELD}"}}}'>Checked 30 Jun 2027</p>`,
				ALLOWED_ROWS,
				words,
			).counts["computed dates"],
			0,
		);
	});

	it("holds a letter tile's letter that stands in no drawing", () => {
		assert.match(
			readFindings('<span class="letter-tile" aria-hidden="true">D</span>')[0],
			LIES_IN_NO_ELEMENT_MARKED_PATTERN,
		);
	});

	it("counts no computed date of a fill that is no object of values, or no JSON, and finds the fill", () => {
		const words = {
			...context,
			readWord: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};

		for (const fill of ["5", "not json"]) {
			const result = run(
				`<p data-label="a.checked" data-label-fill='${fill}'>Checked</p>`,
				ALLOWED_ROWS,
				words,
			);
			assert.equal(result.counts["computed dates"], 0, fill);
			assert.equal(result.findings.length, 1, fill);
		}
	});

	it("finds a day of a fill that is null, as neither a day nor a field", () => {
		const words = {
			...context,
			readWord: (key) => (key === "a.checked" ? "Checked {date}" : WORDS[key]),
		};

		assert.match(
			run(
				'<p data-label="a.checked" data-label-fill=\'{"date":{"day":null}}\'>Checked</p>',
				ALLOWED_ROWS,
				words,
			).findings[0],
			DAY_THAT_IS_NEITHER_NOR_FIELD_PATTERN,
		);
	});

	it("finds a fill whose value is null, a value that names no source", () => {
		assert.match(
			readFindings(
				`<p data-field="a/b.json#ask" data-field-fill='{"kind":null,"name":{"field":"${NAME}"}}'>Which x is Amazon EBS?</p>`,
			)[0],
			GIVES_NO_SOURCE_FOR_KIND_PATTERN,
		);
	});

	it("passes a link whose text is the path of its own address, broken at its slashes by markup, and counts it a marked element", () => {
		const result = run(
			`<a data-address-path href="${ADDRESS}#billing"><span>https://docs.aws.amazon.com/<wbr>efs/latest/ug/<wbr>features.html</span><svg viewBox="0 0 1 1"><path d="M0 0"/></svg></a>`,
		);

		assert.deepEqual(result.findings, []);
		assert.equal(result.counts["marked elements"], 1);
	});

	it("finds a marked link whose text is not the path of its own address, and passes the right one beside it", () => {
		const right = `<a data-address-path href="${ADDRESS}">${ADDRESS_PATH}</a>`;
		const findings = readFindings(
			right +
				`<a data-address-path href="${ADDRESS}">/efs/latest/ug/other.html</a>`,
		);

		assert.equal(findings.length, 1);
		assert.match(findings[0], WRONG_FULL_LINK_PATTERN);
	});

	it("finds a marked link whose text holds more than the path", () => {
		const findings = readFindings(
			`<a data-address-path href="${ADDRESS}">${ADDRESS_PATH} <span>and more</span></a>`,
		);

		assert.equal(findings.length, 1);
		assert.match(findings[0], FOR_THE_FULL_ADDRESS_OF_ITS_HREF_PATTERN);
	});

	it("finds the mark on an element with no href", () => {
		const findings = readFindings(
			`<span data-address-path>${ADDRESS_PATH}</span>`,
		);

		assert.equal(findings.length, 1);
		assert.match(findings[0], ADDRESS_PATH_ON_SPAN_PATTERN);
	});

	it("finds a marked link whose href is no web address", () => {
		const findings = readFindings(
			`<a data-address-path href="../terms/index.html">/terms/index.html</a>`,
		);

		assert.equal(findings.length, 1);
		assert.match(findings[0], HREF_TERMS_INDEX_HTML_IS_NO_WEB_ADDRESS_PATTERN);
	});

	it("finds the path of an address written as text with no mark, though a marked link beside it passes", () => {
		const findings = readFindings(
			`<a data-address-path href="${ADDRESS}">${ADDRESS_PATH}</a><a href="${ADDRESS}">${ADDRESS_PATH}</a>`,
		);

		assert.equal(findings.length, 1);
		assert.match(findings[0], UNMARKED_FULL_ADDRESS_PATTERN);
	});

	it("finds the path mark on an element that carries another source of its text", () => {
		const findings = readFindings(
			`<a data-address-path data-label="a.kept" href="${ADDRESS}">Kept</a><time datetime="2026-11" data-address-path href="${ADDRESS}">${ADDRESS_PATH}</time>`,
		);

		assert.equal(findings.length, 2);
		assert.match(findings[0], LABEL_AND_DERIVED_TEXT_PATTERN);
		assert.match(findings[1], DERIVED_TEXT_CONFLICT_PATTERN);
	});

	it("names an allowed row that no text of a held page used", () => {
		const used = run("<span>·</span>").used;

		assert.deepEqual(readStaleRows(ALLOWED_ROWS, used), []);
		assert.deepEqual(
			readStaleRows(
				[
					...ALLOWED_ROWS,
					{ ...scope, element: "span", text: "—", why: "a dash" },
				],
				used,
			),
			['p.html: <span> uses no allowed text "—" (a dash)'],
		);
	});
});

it("locates the trailing text outside the parent that owns the valid prefix", () => {
	const words = { "a.b": "Title", "a.full": "Title and details" };
	const check = (markup) =>
		judgePages({
			site: "cloudsoup",
			pages: [{ path: "dist/cloudsoup/index.html", tree: parseHtml(markup) }],
			context: { readWord: (key) => words[key] },
			allowed: [],
		});
	const planted = check(
		'<p><span data-label="a.b">Title</span> and details</p>',
	);
	const lawful = check(
		'<p data-label="a.full"><span>Title</span> and details</p>',
	);
	const counts = { "text nodes": 2, "marked elements": 1, "computed dates": 0 };

	assert.equal(planted.findings.length, 1);
	assert.match(planted.findings[0], UNMARKED_SOUP_TEXT_PATTERN);
	assert.deepEqual(planted.counts, counts);
	assert.deepEqual(lawful.findings, []);
	assert.deepEqual(lawful.counts, counts);
});
