// The planted pages of the texts check: each is a made page, the made data, words and supplements its marks name, and the
// findings the check must give it (a text each finding holds); a page that must be green expects none. One plant for each way a
// text reaches a page unmarked or marked falsely, and a lookalike that must stay green.

const PARTS = "cloudsoup/areas/storage.json#services[id=amazon-ebs].parts";
const FOREST_TIMER = "cloudforest/config#shared.timer.chosen";
const FOREST_TIMER_SECONDS = 180;
// a page of AWS's documentation and the path of it that a link of its own may show as its text
const SOURCE_ADDRESS =
	"https://docs.aws.amazon.com/efs/latest/ug/features.html";
const SOURCE_PATH = "docs.aws.amazon.com/…/features.html";

const FOREST_SCORE = "cloudforest/config#games.all.scoreText.wrongSure";
const NAME = "cloudsoup/areas/storage.json#services[id=amazon-ebs].name";
const SENTENCE = "cloudsoup/areas/storage.json#services[id=amazon-ebs].lead";
const TEMPLATE = "cloudforest/asks.json#asks[0].wording";
const CHECKED_ON = "cloudsunset/register.json#checked_on";
const ENDS = "cloudsunset/register.json#retirements[id=x].ends";
const MIGRATION = "cloudballoon/index.json#groups[0].area_name";
const COST = "cloudballoon/index.json#groups[1].area_name";
const DATA = {
	[MIGRATION]: "Migration",
	[COST]: "Cost",
	[CHECKED_ON]: "2026-11-22",
	[ENDS]: "2027-06-30",
	[NAME]: "Amazon EBS",
	"cloudsoup/areas/storage.json#services[id=amazon-efs].name": "Amazon EFS",
	[SENTENCE]: "Amazon EBS stores blocks",
	[PARTS]: ["one", "two"],
	[TEMPLATE]: "Which {kind} is {name}?",
};
const SUPPLEMENTS = {
	"cloud-line": "An unofficial reference",
	"cloud-line#extra": "More words",
};
const WORDS = {
	"timer.reading": "{clock}",
	"all.wrong": "Wrong: {points}",
	"question.progress": "{counter} · {score}",
	"question.counter": "Question {n} of {m}",
	"question.score": "{count} right",
	"end.of": "{n} of {m} right",
	"home.noQuestions": "No questions on {areas}.",
	"common.title": "Storage & more",
	"common.skip": "Skip to the content",
	"common.service": "service",
	"common.count": { one: "One service", many: "{count} services" },
	"common.checked": "Checked {date}",
};
// the dash of a range, held to its two ends by word joiners
const RANGE_DASH = "⁠–⁠";
const ALLOWED = [
	{ text: "·", element: "span", why: "a separator between two marked texts" },
	{
		text: RANGE_DASH,
		element: "p.period",
		between: "time",
		why: "the dash of a month range",
	},
];
const CHECKED = '{"date":{"day":"2026-11-22"}}';
const CHECKED_FIELD = `{"date":{"day":{"field":"${CHECKED_ON}"}}}`;

const context = {
	resolve: (ref) =>
		ref in DATA
			? { found: true, value: DATA[ref] }
			: { found: false, why: "the planted data holds no such field" },
	supplement: (ref) =>
		ref in SUPPLEMENTS
			? { found: true, value: SUPPLEMENTS[ref] }
			: { found: false, why: "the planted supplements hold no such name" },
	word: (key) => WORDS[key],
	setting: (ref) => {
		if (ref === FOREST_TIMER)
			return { found: true, value: FOREST_TIMER_SECONDS };
		if (ref === FOREST_SCORE) return { found: true, value: "−2" };
		return { found: false, why: "the planted config holds no such setting" };
	},
};
const KIND_AND_NAME = `{"kind":{"label":"common.service"},"name":{"field":"${NAME}"}}`;
const EMPTY_AREAS = JSON.stringify({
	areas: { disjunction: [MIGRATION, COST] },
});

const page = (body) =>
	`<!doctype html>\n<html lang="en">\n<head>\n<title>A title no page shows as text</title>\n</head>\n<body>\n${body}\n</body>\n</html>`;
const plant = (name, body, expect = []) => ({
	name,
	pages: { "index.html": page(body) },
	context,
	expect,
	input: {
		allowed: ALLOWED.map((row) => ({
			...row,
			site: "plant",
			file: `plant "${name}" index.html`,
		})),
	},
});
const progress = (text) =>
	`<p data-label="question.progress" data-label-fill='{"counter":{"label":"question.counter","fill":{"m":8,"n":2}},"score":{"label":"question.score","fill":{"count":1}}}'>${text}</p>`;
const score = (text) =>
	`<p data-label="end.of" data-label-fill='{"m":8,"n":2}'>${text}</p>`;
const range = `<time datetime="2027-03">Mar 2027</time>${RANGE_DASH}<time datetime="2027-07">Jul 2027</time>`;

const timer = (ref, shown) =>
	`<span data-label="timer.reading" data-label-fill='{"clock":{"clock":{"setting":"${ref}"}}}'>${shown}</span>`;
const wrong = (shown) =>
	`<span data-label="all.wrong" data-label-fill='{"points":{"setting":"${FOREST_SCORE}"}}'>Wrong: ${shown}</span>`;

export const PLANTS = [
	plant(
		"a clock and signed score from the Forest config",
		timer(FOREST_TIMER, "3:00") + wrong("−2"),
	),
	plant("a stale Forest timer", timer(FOREST_TIMER, "4:00"), ['shows "4:00"']),
	plant(
		"a missing Forest timer path",
		timer(FOREST_TIMER + ".absent", "3:00"),
		["without whole nonnegative seconds"],
	),
	plant("a stale signed Forest score", wrong("−1"), ['shows "Wrong: −1"']),
	plant(
		"two filled phrases in a translated header",
		progress("Question 2 of 8 · 1 right"),
	),
	plant("a wrong inner word", progress("Answer 2 of 8 · 1 right"), [
		'shows "Answer 2 of 8 · 1 right" for the word question.progress',
	]),
	plant("two numeric slots in a translated score", score("2 of 8 right")),
	plant("two numbers swapped in a translated score", score("8 of 2 right"), [
		'shows "8 of 2 right" for the word end.of',
	]),
	plant(
		"the same range dash elsewhere on the page",
		`<p class="period">${range}</p><p>${range}</p>`,
		[`the text "${RANGE_DASH}" lies in no element marked`],
	),
	plant(
		"every text marked, an entity, a separator and the unseen",
		[
			'<h1 data-label="common.title">Storage &amp; more</h1>',
			`<p data-field="${NAME}">Amazon EBS</p>`,
			`<p data-field="${NAME}">Amazon <b>EBS</b></p>`,
			`<p data-field="${NAME}">\n  Amazon\n  EBS\n</p>`,
			'<p data-label="common.skip">Skip <span>to the content</span></p>',
			'<p data-label="common.count" data-label-fill=\'{"count":4}\'>4 services</p>',
			'<p data-label="common.count" data-label-fill=\'{"count":1}\'>One service</p>',
			'<div hidden><p data-label="common.skip">Skip to the content</p></div>',
			'<span aria-hidden="true">·</span>',
			'<script>var shown = "not a text of the page";</script><style>.a::after { content: "not a text" }</style>',
			"<template><p>kept for a script</p></template><noscript>kept for a browser without a script</noscript>",
			"<svg><defs><text>a definition</text></defs></svg>",
		].join("\n"),
	),
	plant("a text no mark holds", "<p>Block storage for servers</p>", [
		"lies in no element marked",
	]),
	plant(
		"a text in a hidden subtree no mark holds",
		"<div hidden><p>A dialog a press reveals</p></div>",
		['"A dialog a press reveals" lies in no element marked'],
	),
	plant(
		"a text beside a marked element, not inside it",
		`<div><span data-field="${NAME}">Amazon EBS</span> and Amazon EFS</div>`,
		['"and Amazon EFS" lies in no element marked'],
	),
	plant("a text in a heading no mark holds", '<h2 class="lead">Storage</h2>', [
		'"Storage" lies in no element marked',
	]),
	plant(
		"a text inside a drawing, unmarked",
		'<svg viewBox="0 0 10 10"><text x="1" y="1">S3</text></svg>',
		['"S3" lies in no element marked'],
	),
	plant("a separator no allowed row holds", "<span>§</span>", [
		'"§" lies in no element marked',
	]),
	plant(
		"a text from another field of the data",
		`<p data-field="${NAME}">Amazon EFS</p>`,
		['shows "Amazon EFS", which differs from its field'],
	),
	plant(
		"a text one letter off its field",
		`<p data-field="${NAME}">Amazon Ebs</p>`,
		['shows "Amazon Ebs", which differs from its field'],
	),
	plant("a text cut short", `<p data-field="${NAME}">Amazon</p>`, [
		'shows "Amazon", which differs from its field',
	]),
	plant(
		"words added inside a text of the data by a marked child",
		`<p data-field="${SENTENCE}">Amazon EBS <span data-label="common.service">service</span> stores blocks</p>`,
		['shows "Amazon EBS service stores blocks", which differs from its field'],
	),
	plant(
		"a field the data does not hold",
		'<p data-field="cloudsoup/areas/storage.json#services[id=amazon-xyz].name">Amazon XYZ</p>',
		["names no field"],
	),
	plant("a field that holds no text", `<p data-field="${PARTS}">one two</p>`, [
		"names a field that holds no text",
	]),
	plant(
		"a word shown in a text that is not its own",
		'<p data-label="common.skip">Costs nothing, used by 4 million teams</p>',
		['shows "Costs nothing, used by 4 million teams" for the word common.skip'],
	),
	plant(
		"a key that names no word",
		'<p data-label="common.nothing">Anything</p>',
		["names no word of the site or the family"],
	),
	plant(
		"a word with placeholders and no fill",
		'<p data-label="common.count">4 services</p>',
		["carries no data-label-fill"],
	),
	plant(
		"a disjunction of area names from their fields",
		`<p data-label="home.noQuestions" data-label-fill='${EMPTY_AREAS}'>No questions on Migration or Cost.</p>`,
	),
	plant(
		"a wrong area name in a disjunction",
		`<p data-label="home.noQuestions" data-label-fill='${EMPTY_AREAS}'>No questions on Migration or Sales.</p>`,
		[
			'shows "No questions on Migration or Sales." for the word home.noQuestions',
		],
	),
	plant(
		"a template with its values, right",
		`<p data-field="${TEMPLATE}" data-field-fill='${KIND_AND_NAME}'>Which service is Amazon EBS?</p>`,
	),
	plant(
		"a template with its values, wrong",
		`<p data-field="${TEMPLATE}" data-field-fill='${KIND_AND_NAME}'>Which service is Amazon EFS?</p>`,
		["which differs from its field"],
	),
	plant(
		"a template filled with a name the data does not hold",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"},"name":"Amazon Invented"}'>Which service is Amazon Invented?</p>`,
		['gives the literal "Amazon Invented" for {name}'],
	),
	plant(
		"a template filled with a number for a slot that is no count",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"},"name":9000}'>Which service is 9000?</p>`,
		["gives the number 9000 for {name}"],
	),
	plant(
		"a template filled from a field the data does not hold",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"},"name":{"field":"cloudsoup/areas/storage.json#services[id=none].name"}}'>x</p>`,
		["which names no field"],
	),
	plant(
		"a template shown with no values",
		`<p data-field="${TEMPLATE}">Which {kind} is {name}?</p>`,
		["carries no data-field-fill"],
	),
	plant(
		"a template with a value missing",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"}}'>Which service is {name}?</p>`,
		["gives no value for the placeholder {name}"],
	),
	plant(
		"a template with a value it has no place for",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"},"name":{"field":"${NAME}"},"size":1}'>Which service is Amazon EBS?</p>`,
		["gives a value for {size}"],
	),
	plant(
		"a text of a supplement, right",
		'<p data-supplement="cloud-line">An unofficial reference</p>',
	),
	plant(
		"a text of a supplement, with its path",
		'<p data-supplement="cloud-line#extra">More words</p>',
	),
	plant(
		"a text of a supplement, wrong",
		'<p data-supplement="cloud-line">An official reference</p>',
		["differs from its field"],
	),
	plant(
		"a supplement that is not there",
		'<p data-supplement="no-such-line">Words</p>',
		["names no field"],
	),
	plant(
		"a text with two sources",
		`<p data-label="common.skip" data-field="${NAME}">Amazon EBS</p>`,
		["one source a text"],
	),
	plant("a mark with no value", '<p data-field="">Amazon EBS</p>', [
		"with no value",
	]),
	plant(
		"an entity the reader does not know",
		'<p data-label="common.title">Storage &bogus; more</p>',
		[
			"holds an entity the reader of the pages does not know",
			"for the word common.title",
		],
	),
	plant(
		"a day, a month, a year, a range and a count written as the page writes them, a word filled with a day, a drawing hidden",
		[
			'<p><time datetime="2026-12-07" data-now>7 Dec 2026</time> <time datetime="2026-11">Nov 2026</time> <time datetime="2027">2027</time></p>',
			`<p class="period"><time datetime="2027-03">Mar</time>${RANGE_DASH}<time datetime="2027-07">Jul 2027</time> </p><section><span data-count="rows">1</span><div class="row"></div></section>`,
			`<p data-label="common.checked" data-label-fill='${CHECKED}'>Checked <time datetime="2026-11-22" data-now>22 Nov 2026</time></p>`,
			`<p data-label="common.checked" data-label-fill='${CHECKED_FIELD}'>Checked <time datetime="2026-11-22" data-field="${CHECKED_ON}">22 Nov 2026</time></p>`,
			`<p><time datetime="2027-06-30" data-field="${ENDS}">30 Jun 2027</time></p>`,
			'<span class="row-icon letter-tile" aria-hidden="true"><svg viewBox="0 0 24 24"><text x="12" y="17">D</text></svg></span>',
		].join("\n"),
	),
	plant(
		"a word filled with a day of the data that is not the data's",
		`<p data-label="common.checked" data-label-fill='${CHECKED_FIELD}'>Checked <time datetime="1999-01-01" data-now>1 Jan 1999</time></p>`,
		['shows "Checked 1 Jan 1999" for the word common.checked'],
	),
	plant(
		"a day of the data invented in its <time>",
		`<p><time datetime="2031-01-01" data-field="${ENDS}">1 Jan 2031</time></p>`,
		['datetime="2031-01-01" differs from its field'],
	),
	plant(
		"a day of the data written otherwise than its value",
		`<p><time datetime="2027-06-30" data-field="${ENDS}">1 Jul 2027</time></p>`,
		['shows "1 Jul 2027" for the day 2027-06-30'],
	),
	plant(
		"words in a drawing hidden from a screen reader that is no letter tile",
		'<span aria-hidden="true"><svg viewBox="0 0 24 24"><text>Shut down 2025</text></svg></span>',
		['"Shut down 2025" lies in no element marked'],
	),
	plant(
		"a letter tile holding more than one letter",
		'<span class="letter-tile" aria-hidden="true"><svg viewBox="0 0 24 24"><text>DB</text></svg></span>',
		['"DB" lies in no element marked'],
	),
	plant(
		"an abbreviated month across years",
		'<p class="period"><time datetime="2026-12">Dec</time>' +
			RANGE_DASH +
			'<time datetime="2027-01">Jan 2027</time></p>',
		['shows "Dec" for the month'],
	),
	plant(
		"a reversed range",
		'<p class="period"><time datetime="2027-07">Jul 2027</time>' +
			RANGE_DASH +
			'<time datetime="2027-03">Mar 2027</time></p>',
		["range ends"],
	),
	plant(
		"a fractional count fill",
		'<p data-label="common.count" data-label-fill="{&quot;count&quot;:1.5}">1.5 services</p>',
		["whole"],
	),
	plant(
		"a fill gives two sources",
		`<p data-field="${TEMPLATE}" data-field-fill='{"name":{"field":"${NAME}","label":"common.skip"},"kind":{"label":"common.service"}}'>Which service is Amazon EBS?</p>`,
		["one source"],
	),
	plant(
		"a supplied day loses its field",
		`<p data-label="common.checked" data-label-fill='${CHECKED_FIELD}'>Checked <time datetime="2026-11-22" data-now>22 Nov 2026</time></p>`,
		["must carry"],
	),
	plant(
		"multiple single letters in a tile",
		'<span class="letter-tile" aria-hidden="true"><svg><text>A</text><text>B</text></svg></span>',
		[
			'the text "A" lies in no element marked',
			'the text "B" lies in no element marked',
		],
	),
	plant(
		"a standalone day loses its field",
		'<time datetime="2027-06-30">30 Jun 2027</time>',
		["must carry"],
	),
	plant(
		"a fractional count behind a singular word",
		`<p data-label="common.count" data-label-fill='{"count":0.5}'>One service</p>`,
		["whole"],
	),
	plant(
		"an impossible month in a complete date",
		'<time datetime="2027-99-33">x</time>',
		["is no day"],
	),
	plant(
		"a month's name alone, in no range",
		'<p><time datetime="2027-03">Mar</time></p>',
		['shows "Mar" for the month 2027-03'],
	),
	plant(
		"a day written otherwise than its datetime",
		'<time datetime="2026-12-07" data-now>8 Dec 2026</time>',
		['shows "8 Dec 2026" for the day 2026-12-07, written "7 Dec 2026"'],
	),
	plant(
		"a month written with another year",
		'<time datetime="2026-11">Nov 2027</time>',
		['shows "Nov 2027" for the month 2026-11'],
	),
	plant("a time with no datetime", "<time>7 Dec 2026</time>", [
		'"7 Dec 2026" lies in no element marked',
	]),
	plant(
		"a datetime that is no day, month or year",
		'<time datetime="7 Dec">7 Dec</time>',
		['datetime="7 Dec" is no day, month or year'],
	),
	plant(
		"a count that is no whole number",
		'<span data-count="rows">17 rows</span>',
		['shows "17 rows" for a count, which is a whole number alone'],
	),
	plant(
		"a count that names nothing it counts",
		'<span data-count="">17</span>',
		["carries data-count with no value"],
	),
	plant(
		"a word filled with a day written otherwise",
		`<p data-label="common.checked" data-label-fill='${CHECKED}'>Checked 23 Nov 2026</p>`,
		['shows "Checked 23 Nov 2026" for the word common.checked'],
	),
	plant(
		"a word filled with a day that is no day",
		'<p data-label="common.checked" data-label-fill=\'{"date":{"day":"tomorrow"}}\'>Checked tomorrow</p>',
		['gives {date} the day "tomorrow", which is no day'],
	),
	plant(
		"a text hidden from a screen reader that is no drawing",
		'<span aria-hidden="true">Storage</span>',
		['"Storage" lies in no element marked'],
	),
	plant(
		"a link that shows the path of its own address, broken at its slashes",
		`<a data-address-path href="${SOURCE_ADDRESS}#billing">docs.aws.amazon.com/<wbr>…/<wbr>features.html</a>`,
	),
	plant(
		"a link marked as its address path that shows another path",
		`<a data-address-path href="${SOURCE_ADDRESS}">/efs/latest/ug/other.html</a>`,
		["for the abbreviated address of its href"],
	),
	plant(
		"the address path mark on an element with no href",
		`<span data-address-path>${SOURCE_PATH}</span>`,
		["an element with no href"],
	),
	plant(
		"the address path mark on a link of no web address",
		`<a data-address-path href="../terms/index.html">/terms/index.html</a>`,
		["is no web address"],
	),
	plant(
		"the path of an address shown with no mark",
		`<a href="${SOURCE_ADDRESS}">${SOURCE_PATH}</a>`,
		[`"${SOURCE_PATH}" lies in no element marked`],
	),
];
