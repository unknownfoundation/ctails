// Exercise marked enumerations on controlled pages so the check can prove both lawful and refused text.

const STATUS = "cloudsunset/register#retirements[].status";

const STATUS_VALUES = ["announced", "closed-to-new", "ending", "ended"];

const CATEGORY = "cloudsunset/register#retirements[].category";

const WORDS_OF_SITE = {
	"status.announced": "Announced",
	"status.noNewCustomers": "No new customers",
	"status.ending": "Ending",
	"status.ended": { one: "Ended", many: "Ended" },
};

const MAP = {
	[STATUS]: {
		announced: "status.announced",
		"closed-to-new": "status.noNewCustomers",
		ending: "status.ending",
		ended: "status.ended",
	},
};

const context = {
	listClosedSets: () => [
		{
			product: "cloudsunset",
			schema: "register",
			field: "retirements[].status",
			alternative: null,
			nullable: false,
			values: STATUS_VALUES,
		},
		{
			product: "cloudsunset",
			schema: "register",
			field: "retirements[].category",
			alternative: null,
			nullable: false,
			values: ["analytics", "databases"],
		},
	],
	readWord: (key) => WORDS_OF_SITE[key],
};

const buildPageMarkup = (body) =>
	`<!doctype html>\n<html lang="en">\n<head>\n<title>A title</title>\n</head>\n<body>\n${body}\n</body>\n</html>`;

const buildShownWord = (value, key, { text, set = STATUS }) =>
	`<span data-closed-set="${set}" data-closed-value="${value}" data-label="${key}">${text}</span>`;

const buildPlant = (name, body, { expect = [], words = MAP } = {}) => ({
	name,
	pages: { "index.html": buildPageMarkup(body) },
	context,
	input: { words },
	expect,
});

export const PLANTS = [
	buildPlant(
		"every value shown by its word",
		[
			buildShownWord("announced", "status.announced", { text: "Announced" }),
			buildShownWord("closed-to-new", "status.noNewCustomers", {
				text: "No new customers",
			}),
			buildShownWord("ending", "status.ending", { text: "Ending" }),
			buildShownWord("ended", "status.ended", { text: "Ended" }),
		].join("\n"),
	),
	buildPlant(
		"a value the set does not hold",
		buildShownWord("gone", "status.ended", { text: "Ended" }),
		{ expect: ['shows the value "gone", which the set'] },
	),
	buildPlant(
		"an unknown closed set",
		buildShownWord("ended", "status.ended", {
			text: "Ended",
			set: "cloudsunset/register#retirements[].mood",
		}),
		{ expect: ["names no closed set in the product’s closed-sets record"] },
	),
	buildPlant(
		"a value with no word key",
		`<span data-closed-set="${STATUS}" data-closed-value="ended">Ended</span>`,
		{ expect: ["with no data-label: the value has no word"] },
	),
	buildPlant(
		"a value whose key names no word",
		buildShownWord("ended", "status.over", { text: "Over" }),
		{
			expect: [
				"names no word of the site or the family",
				"which closed-words/words.json maps to status.ended",
			],
		},
	),
	buildPlant(
		"a value shown by another value’s word",
		buildShownWord("ended", "status.ending", { text: "Ending" }),
		{ expect: ["which closed-words/words.json maps to status.ended"] },
	),
	buildPlant(
		"a value shown in another text than its word",
		buildShownWord("ended", "status.ended", { text: "Over" }),
		{ expect: ['its word status.ended is "Ended" or "Ended"'] },
	),
	buildPlant(
		"a value without a mark of its set",
		'<span data-closed-value="ended" data-label="status.ended">Ended</span>',
		{ expect: ["carries data-closed-set and data-closed-value apart"] },
	),
	buildPlant(
		"a set without a mark of its value",
		`<span data-closed-set="${STATUS}" data-label="status.ended">Ended</span>`,
		{ expect: ["carries data-closed-set and data-closed-value apart"] },
	),
	buildPlant(
		"a value of a set that has no word in the map",
		buildShownWord("ended", "status.ended", { text: "Ended" }),
		{
			expect: [
				'the value "announced" of the set',
				'the value "closed-to-new" of the set',
				'the value "ending" of the set',
			],
			words: { [STATUS]: { ended: "status.ended" } },
		},
	),
	buildPlant(
		"a value mapped to a key that names no word",
		buildShownWord("ended", "status.ended", { text: "Ended" }),
		{
			expect: ["is mapped to status.over, which names no word"],
			words: { [STATUS]: { ...MAP[STATUS], ending: "status.over" } },
		},
	),
	buildPlant(
		"a map row for a value the set does not hold",
		buildShownWord("ended", "status.ended", { text: "Ended" }),
		{
			expect: ['maps "gone" of'],
			words: { [STATUS]: { ...MAP[STATUS], gone: "status.ended" } },
		},
	),
	buildPlant(
		"an unused closed set does not require a page mark",
		buildShownWord("ended", "status.ended", { text: "Ended" }),
		{ expect: [], words: MAP },
	),
	buildPlant(
		"a second set shown with no map row",
		`${buildShownWord("ended", "status.ended", { text: "Ended" })}\n${buildShownWord("analytics", "status.ended", { text: "Ended", set: CATEGORY })}`,
		{
			expect: [
				'the value "analytics" of the set',
				'the value "databases" of the set',
			],
			words: MAP,
		},
	),
];
