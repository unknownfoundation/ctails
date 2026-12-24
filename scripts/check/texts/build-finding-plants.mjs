// Plants distinguish unmarked and falsely marked text from lawful lookalikes.

const PARTS = "cloudsoup/areas/storage.json#services[id=amazon-ebs].parts";
const FOREST_TIMER = "cloudforest/config#shared.timer.chosen";
const FOREST_TIMER_SECONDS = 180;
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
const RANGE_DASH = "⁠–⁠";
const ALLOWED_ROWS = [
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
	resolve: (reference) =>
		reference in DATA
			? { found: true, value: DATA[reference] }
			: { found: false, why: "the planted data holds no such field" },
	readSupplement: (reference) =>
		reference in SUPPLEMENTS
			? { found: true, value: SUPPLEMENTS[reference] }
			: { found: false, why: "the planted supplements hold no such name" },
	readWord: (key) => WORDS[key],
	readSetting: (reference) => {
		if (reference === FOREST_TIMER)
			return { found: true, value: FOREST_TIMER_SECONDS };
		if (reference === FOREST_SCORE) return { found: true, value: "−2" };

		return { found: false, why: "the planted config holds no such setting" };
	},
};
const KIND_AND_NAME = `{"kind":{"label":"common.service"},"name":{"field":"${NAME}"}}`;
const EMPTY_AREAS = JSON.stringify({
	areas: { disjunction: [MIGRATION, COST] },
});

const buildPageMarkup = (body) =>
	`<!doctype html>\n<html lang="en">\n<head>\n<title>A title no page shows as text</title>\n</head>\n<body>\n${body}\n</body>\n</html>`;
const buildPlant = (name, body, expect = []) => ({
	name,
	pages: { "index.html": buildPageMarkup(body) },
	context,
	expect,
	input: {
		allowed: ALLOWED_ROWS.map((row) => ({
			...row,
			site: "plant",
			file: `plant "${name}" index.html`,
		})),
	},
});
const buildProgressMarkup = (text) =>
	`<p data-label="question.progress" data-label-fill='{"counter":{"label":"question.counter","fill":{"m":8,"n":2}},"score":{"label":"question.score","fill":{"count":1}}}'>${text}</p>`;
const calculateScore = (text) =>
	`<p data-label="end.of" data-label-fill='{"m":8,"n":2}'>${text}</p>`;
const range = `<time datetime="2027-03">Mar 2027</time>${RANGE_DASH}<time datetime="2027-07">Jul 2027</time>`;

const buildTimerMarkup = (reference, shown) =>
	`<span data-label="timer.reading" data-label-fill='{"clock":{"clock":{"setting":"${reference}"}}}'>${shown}</span>`;
const buildWrongVerdictMarkup = (shown) =>
	`<span data-label="all.wrong" data-label-fill='{"points":{"setting":"${FOREST_SCORE}"}}'>Wrong: ${shown}</span>`;

export const PLANTS = [
	buildPlant(
		"a clock and signed score from the Forest config",
		buildTimerMarkup(FOREST_TIMER, "3:00") + buildWrongVerdictMarkup("−2"),
	),
	buildPlant("a stale Forest timer", buildTimerMarkup(FOREST_TIMER, "4:00"), [
		'shows "4:00"',
	]),
	buildPlant(
		"a missing Forest timer path",
		buildTimerMarkup(`${FOREST_TIMER}.absent`, "3:00"),
		["without whole nonnegative seconds"],
	),
	buildPlant("a stale signed Forest score", buildWrongVerdictMarkup("−1"), [
		'shows "Wrong: −1"',
	]),
	buildPlant(
		"two filled phrases in a translated header",
		buildProgressMarkup("Question 2 of 8 · 1 right"),
	),
	buildPlant(
		"a wrong inner word",
		buildProgressMarkup("Answer 2 of 8 · 1 right"),
		['shows "Answer 2 of 8 · 1 right" for the word question.progress'],
	),
	buildPlant(
		"two numeric slots in a translated score",
		calculateScore("2 of 8 right"),
	),
	buildPlant(
		"two numbers swapped in a translated score",
		calculateScore("8 of 2 right"),
		['shows "8 of 2 right" for the word end.of'],
	),
	buildPlant(
		"the same range dash elsewhere on the page",
		`<p class="period">${range}</p><p>${range}</p>`,
		[`the text "${RANGE_DASH}" lies in no element marked`],
	),
	buildPlant(
		"every text marked, an entity, a separator and the unseen",
		[
			'<h1 data-label="common.title">Storage &amp; more</h1>',
			`<p data-field="${NAME}">Amazon EBS</p>`,
			`<p data-field="${NAME}">Amazon <b>EBS</b></p>`,
			`<p data-field="${NAME}">\n  Amazon\n  EBS\n</p>`,
			'<p data-label="common.skip">Skip <span>to the content</span></p>',
			// biome-ignore lint/security/noSecrets: Check plant for a plural service count.
			'<p data-label="common.count" data-label-fill=\'{"count":4}\'>4 services</p>',
			// biome-ignore lint/security/noSecrets: Check plant for a singular service count.
			'<p data-label="common.count" data-label-fill=\'{"count":1}\'>One service</p>',
			'<div hidden><p data-label="common.skip">Skip to the content</p></div>',
			// biome-ignore lint/security/noSecrets: Check plant for a hidden punctuation marker.
			'<span aria-hidden="true">·</span>',
			'<script>var shown = "not a text of the page";</script><style>.a::after { content: "not a text" }</style>',
			"<template><p>kept for a script</p></template><noscript>kept for a browser without a script</noscript>",
			"<svg><defs><text>a definition</text></defs></svg>",
		].join("\n"),
	),
	buildPlant("a text no mark holds", "<p>Block storage for servers</p>", [
		"lies in no element marked",
	]),
	buildPlant(
		"a text in a hidden subtree no mark holds",
		"<div hidden><p>A dialog a press reveals</p></div>",
		['"A dialog a press reveals" lies in no element marked'],
	),
	buildPlant(
		"a text beside a marked element, not inside it",
		`<div><span data-field="${NAME}">Amazon EBS</span> and Amazon EFS</div>`,
		['"and Amazon EFS" lies in no element marked'],
	),
	buildPlant(
		"a text in a heading no mark holds",
		// biome-ignore lint/security/noSecrets: Check plant for a visible heading.
		'<h2 class="lead">Storage</h2>',
		['"Storage" lies in no element marked'],
	),
	buildPlant(
		"a text inside a drawing, unmarked",
		'<svg viewBox="0 0 10 10"><text x="1" y="1">S3</text></svg>',
		['"S3" lies in no element marked'],
	),
	buildPlant("a separator no allowed row holds", "<span>§</span>", [
		'"§" lies in no element marked',
	]),
	buildPlant(
		"a text from another field of the data",
		`<p data-field="${NAME}">Amazon EFS</p>`,
		['shows "Amazon EFS", which differs from its field'],
	),
	buildPlant(
		"a text one letter off its field",
		`<p data-field="${NAME}">Amazon Ebs</p>`,
		['shows "Amazon Ebs", which differs from its field'],
	),
	buildPlant("a text cut short", `<p data-field="${NAME}">Amazon</p>`, [
		'shows "Amazon", which differs from its field',
	]),
	buildPlant(
		"words added inside a text of the data by a marked child",
		`<p data-field="${SENTENCE}">Amazon EBS <span data-label="common.service">service</span> stores blocks</p>`,
		['shows "Amazon EBS service stores blocks", which differs from its field'],
	),
	buildPlant(
		"a field the data does not hold",
		'<p data-field="cloudsoup/areas/storage.json#services[id=amazon-xyz].name">Amazon XYZ</p>',
		["names no field"],
	),
	buildPlant(
		"a field that holds no text",
		`<p data-field="${PARTS}">one two</p>`,
		["names a field that holds no text"],
	),
	buildPlant(
		"a word shown in a text that is not its own",
		'<p data-label="common.skip">Costs nothing, used by 4 million teams</p>',
		['shows "Costs nothing, used by 4 million teams" for the word common.skip'],
	),
	buildPlant(
		"a key that names no word",
		'<p data-label="common.nothing">Anything</p>',
		["names no word of the site or the family"],
	),
	buildPlant(
		"a word with placeholders and no fill",
		'<p data-label="common.count">4 services</p>',
		["carries no data-label-fill"],
	),
	buildPlant(
		"a disjunction of area names from their fields",
		`<p data-label="home.noQuestions" data-label-fill='${EMPTY_AREAS}'>No questions on Migration or Cost.</p>`,
	),
	buildPlant(
		"a wrong area name in a disjunction",
		`<p data-label="home.noQuestions" data-label-fill='${EMPTY_AREAS}'>No questions on Migration or Sales.</p>`,
		[
			'shows "No questions on Migration or Sales." for the word home.noQuestions',
		],
	),
	buildPlant(
		"a template with its values, right",
		`<p data-field="${TEMPLATE}" data-field-fill='${KIND_AND_NAME}'>Which service is Amazon EBS?</p>`,
	),
	buildPlant(
		"a template with its values, wrong",
		`<p data-field="${TEMPLATE}" data-field-fill='${KIND_AND_NAME}'>Which service is Amazon EFS?</p>`,
		["which differs from its field"],
	),
	buildPlant(
		"a template filled with a name the data does not hold",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"},"name":"Amazon Invented"}'>Which service is Amazon Invented?</p>`,
		['gives the literal "Amazon Invented" for {name}'],
	),
	buildPlant(
		"a template filled with a number for a slot that is no count",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"},"name":9000}'>Which service is 9000?</p>`,
		["gives the number 9000 for {name}"],
	),
	buildPlant(
		"a template filled from a field the data does not hold",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"},"name":{"field":"cloudsoup/areas/storage.json#services[id=none].name"}}'>x</p>`,
		["which names no field"],
	),
	buildPlant(
		"a template shown with no values",
		`<p data-field="${TEMPLATE}">Which {kind} is {name}?</p>`,
		["carries no data-field-fill"],
	),
	buildPlant(
		"a template with a value missing",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"}}'>Which service is {name}?</p>`,
		["gives no value for the placeholder {name}"],
	),
	buildPlant(
		"a template with a value it has no place for",
		`<p data-field="${TEMPLATE}" data-field-fill='{"kind":{"label":"common.service"},"name":{"field":"${NAME}"},"size":1}'>Which service is Amazon EBS?</p>`,
		["gives a value for {size}"],
	),
	buildPlant(
		"a text of a supplement, right",
		'<p data-supplement="cloud-line">An unofficial reference</p>',
	),
	buildPlant(
		"a text of a supplement, with its path",
		'<p data-supplement="cloud-line#extra">More words</p>',
	),
	buildPlant(
		"a text of a supplement, wrong",
		'<p data-supplement="cloud-line">An official reference</p>',
		["differs from its field"],
	),
	buildPlant(
		"a supplement that is not there",
		'<p data-supplement="no-such-line">Words</p>',
		["names no field"],
	),
	buildPlant(
		"a text with two sources",
		`<p data-label="common.skip" data-field="${NAME}">Amazon EBS</p>`,
		["one source a text"],
	),
	// biome-ignore lint/security/noSecrets: Check plant for a mark with an empty field.
	buildPlant("a mark with no value", '<p data-field="">Amazon EBS</p>', [
		"with no value",
	]),
	buildPlant(
		"an entity the reader does not know",
		'<p data-label="common.title">Storage &bogus; more</p>',
		[
			"holds an entity the reader of the pages does not know",
			"for the word common.title",
		],
	),
	buildPlant(
		"a day, a month, a year, a range and a count written as the page writes them, a word filled with a day, a drawing hidden",
		[
			// biome-ignore lint/security/noSecrets: Check plant for short and full machine-readable dates.
			'<p><time datetime="2026-12-07" data-now>7 Dec 2026</time> <time datetime="2026-11">Nov 2026</time> <time datetime="2027">2027</time></p>',
			`<p class="period"><time datetime="2027-03">Mar</time>${RANGE_DASH}<time datetime="2027-07">Jul 2027</time> </p><section><span data-count="rows">1</span><div class="row"></div></section>`,
			`<p data-label="common.checked" data-label-fill='${CHECKED}'>Checked <time datetime="2026-11-22" data-now>22 Nov 2026</time></p>`,
			`<p data-label="common.checked" data-label-fill='${CHECKED_FIELD}'>Checked <time datetime="2026-11-22" data-field="${CHECKED_ON}">22 Nov 2026</time></p>`,
			`<p><time datetime="2027-06-30" data-field="${ENDS}">30 Jun 2027</time></p>`,
			// biome-ignore lint/security/noSecrets: Check plant for the text in a letter tile.
			'<span class="row-icon letter-tile" aria-hidden="true"><svg viewBox="0 0 24 24"><text x="12" y="17">D</text></svg></span>',
		].join("\n"),
	),
	buildPlant(
		"a word filled with a day of the data that is not the data's",
		`<p data-label="common.checked" data-label-fill='${CHECKED_FIELD}'>Checked <time datetime="1999-01-01" data-now>1 Jan 1999</time></p>`,
		['shows "Checked 1 Jan 1999" for the word common.checked'],
	),
	buildPlant(
		"a day of the data invented in its <time>",
		`<p><time datetime="2031-01-01" data-field="${ENDS}">1 Jan 2031</time></p>`,
		// biome-ignore lint/security/noSecrets: Expected check plant diagnostic for a mismatched date.
		['datetime="2031-01-01" differs from its field'],
	),
	buildPlant(
		"a day of the data written otherwise than its value",
		`<p><time datetime="2027-06-30" data-field="${ENDS}">1 Jul 2027</time></p>`,
		['shows "1 Jul 2027" for the day 2027-06-30'],
	),
	buildPlant(
		"words in a drawing hidden from a screen reader that is no letter tile",
		// biome-ignore lint/security/noSecrets: Check plant for a hidden date illustration.
		'<span aria-hidden="true"><svg viewBox="0 0 24 24"><text>Shut down 2025</text></svg></span>',
		['"Shut down 2025" lies in no element marked'],
	),
	buildPlant(
		"a letter tile holding more than one letter",
		// biome-ignore lint/security/noSecrets: Check plant for a hidden two-letter tile.
		'<span class="letter-tile" aria-hidden="true"><svg viewBox="0 0 24 24"><text>DB</text></svg></span>',
		['"DB" lies in no element marked'],
	),
	buildPlant(
		"an abbreviated month across years",
		// biome-ignore lint/security/noSecrets: Check plant for short markup within a date range.
		'<p class="period"><time datetime="2026-12">Dec</time>' +
			RANGE_DASH +
			'<time datetime="2027-01">Jan 2027</time></p>',
		['shows "Dec" for the month'],
	),
	buildPlant(
		"a reversed range",
		// biome-ignore lint/security/noSecrets: Check plant for the end of a date range.
		'<p class="period"><time datetime="2027-07">Jul 2027</time>' +
			RANGE_DASH +
			'<time datetime="2027-03">Mar 2027</time></p>',
		["range ends"],
	),
	buildPlant(
		"a fractional count fill",
		'<p data-label="common.count" data-label-fill="{&quot;count&quot;:1.5}">1.5 services</p>',
		["whole"],
	),
	buildPlant(
		"a fill gives two sources",
		`<p data-field="${TEMPLATE}" data-field-fill='{"name":{"field":"${NAME}","label":"common.skip"},"kind":{"label":"common.service"}}'>Which service is Amazon EBS?</p>`,
		["one source"],
	),
	buildPlant(
		"a supplied day loses its field",
		`<p data-label="common.checked" data-label-fill='${CHECKED_FIELD}'>Checked <time datetime="2026-11-22" data-now>22 Nov 2026</time></p>`,
		["must carry"],
	),
	buildPlant(
		"multiple single letters in a tile",
		// biome-ignore lint/security/noSecrets: Check plant for hidden letters in an illustration.
		'<span class="letter-tile" aria-hidden="true"><svg><text>A</text><text>B</text></svg></span>',
		[
			'the text "A" lies in no element marked',
			'the text "B" lies in no element marked',
		],
	),
	buildPlant(
		"a standalone day loses its field",
		'<time datetime="2027-06-30">30 Jun 2027</time>',
		["must carry"],
	),
	buildPlant(
		"a fractional count behind a singular word",
		`<p data-label="common.count" data-label-fill='{"count":0.5}'>One service</p>`,
		["whole"],
	),
	buildPlant(
		"an impossible month in a complete date",
		'<time datetime="2027-99-33">x</time>',
		["is no day"],
	),
	buildPlant(
		"a month's name alone, in no range",
		'<p><time datetime="2027-03">Mar</time></p>',
		['shows "Mar" for the month 2027-03'],
	),
	buildPlant(
		"a day written otherwise than its datetime",
		'<time datetime="2026-12-07" data-now>8 Dec 2026</time>',
		['shows "8 Dec 2026" for the day 2026-12-07, written "7 Dec 2026"'],
	),
	buildPlant(
		"a month written with another year",
		'<time datetime="2026-11">Nov 2027</time>',
		['shows "Nov 2027" for the month 2026-11'],
	),
	buildPlant("a time with no datetime", "<time>7 Dec 2026</time>", [
		'"7 Dec 2026" lies in no element marked',
	]),
	buildPlant(
		"a datetime that is no day, month or year",
		'<time datetime="7 Dec">7 Dec</time>',
		['datetime="7 Dec" is no day, month or year'],
	),
	buildPlant(
		"a count that is no whole number",
		// biome-ignore lint/security/noSecrets: Check plant for a numeric count marker.
		'<span data-count="rows">17 rows</span>',
		['shows "17 rows" for a count, which is a whole number alone'],
	),
	buildPlant(
		"a count that names nothing it counts",
		'<span data-count="">17</span>',
		["carries data-count with no value"],
	),
	buildPlant(
		"a word filled with a day written otherwise",
		`<p data-label="common.checked" data-label-fill='${CHECKED}'>Checked 23 Nov 2026</p>`,
		['shows "Checked 23 Nov 2026" for the word common.checked'],
	),
	buildPlant(
		"a word filled with a day that is no day",
		// biome-ignore lint/security/noSecrets: Check plant for a malformed date replacement.
		'<p data-label="common.checked" data-label-fill=\'{"date":{"day":"tomorrow"}}\'>Checked tomorrow</p>',
		['gives {date} the day "tomorrow", which is no day'],
	),
	buildPlant(
		"a text hidden from a screen reader that is no drawing",
		// biome-ignore lint/security/noSecrets: Check plant for hidden duplicate text.
		'<span aria-hidden="true">Storage</span>',
		['"Storage" lies in no element marked'],
	),
	buildPlant(
		"a link that shows the path of its own address, broken at its slashes",
		`<a data-address-path href="${SOURCE_ADDRESS}#billing">docs.aws.amazon.com/<wbr>…/<wbr>features.html</a>`,
	),
	buildPlant(
		"a link marked as its address path that shows another path",
		`<a data-address-path href="${SOURCE_ADDRESS}">/efs/latest/ug/other.html</a>`,
		["for the abbreviated address of its href"],
	),
	buildPlant(
		"the address path mark on an element with no href",
		`<span data-address-path>${SOURCE_PATH}</span>`,
		["an element with no href"],
	),
	buildPlant(
		"the address path mark on a link of no web address",
		`<a data-address-path href="../terms/index.html">/terms/index.html</a>`,
		["is no web address"],
	),
	buildPlant(
		"the path of an address shown with no mark",
		`<a href="${SOURCE_ADDRESS}">${SOURCE_PATH}</a>`,
		[`"${SOURCE_PATH}" lies in no element marked`],
	),
];
