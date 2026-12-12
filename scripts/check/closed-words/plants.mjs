// The planted pages of the closed-words check: each is a made page that shows a value of a made closed set, the made
// words, and the findings the check must give it; a page that must be green expects none.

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
	closedSets: () => [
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
	word: (key) => WORDS_OF_SITE[key],
};

const page = (body) =>
	`<!doctype html>\n<html lang="en">\n<head>\n<title>A title</title>\n</head>\n<body>\n${body}\n</body>\n</html>`;
const shows = (value, key, text, set = STATUS) =>
	`<span data-closed-set="${set}" data-closed-value="${value}" data-label="${key}">${text}</span>`;
const plant = (name, body, expect = [], words = MAP) => ({
	name,
	pages: { "index.html": page(body) },
	context,
	input: { words },
	expect,
});

export const PLANTS = [
	plant(
		"every value shown by its word",
		[
			shows("announced", "status.announced", "Announced"),
			shows("closed-to-new", "status.noNewCustomers", "No new customers"),
			shows("ending", "status.ending", "Ending"),
			shows("ended", "status.ended", "Ended"),
		].join("\n"),
	),
	plant(
		"a value the set does not hold",
		shows("gone", "status.ended", "Ended"),
		['shows the value "gone", which the set'],
	),
	plant(
		"an unknown closed set",
		shows(
			"ended",
			"status.ended",
			"Ended",
			"cloudsunset/register#retirements[].mood",
		),
		["names no closed set in the product’s data/closed-sets.json"],
	),
	plant(
		"a value with no word key",
		`<span data-closed-set="${STATUS}" data-closed-value="ended">Ended</span>`,
		["with no data-label: the value has no word"],
	),
	plant(
		"a value whose key names no word",
		shows("ended", "status.over", "Over"),
		[
			"names no word of the site or the family",
			"which closed-words/words.json maps to status.ended",
		],
	),
	plant(
		"a value shown by another value’s word",
		shows("ended", "status.ending", "Ending"),
		["which closed-words/words.json maps to status.ended"],
	),
	plant(
		"a value shown in another text than its word",
		shows("ended", "status.ended", "Over"),
		['its word status.ended is "Ended" or "Ended"'],
	),
	plant(
		"a value without a mark of its set",
		'<span data-closed-value="ended" data-label="status.ended">Ended</span>',
		["carries data-closed-set and data-closed-value apart"],
	),
	plant(
		"a set without a mark of its value",
		`<span data-closed-set="${STATUS}" data-label="status.ended">Ended</span>`,
		["carries data-closed-set and data-closed-value apart"],
	),
	plant(
		"a value of a set that has no word in the map",
		shows("ended", "status.ended", "Ended"),
		[
			'the value "announced" of the set',
			'the value "closed-to-new" of the set',
			'the value "ending" of the set',
		],
		{ [STATUS]: { ended: "status.ended" } },
	),
	plant(
		"a value mapped to a key that names no word",
		shows("ended", "status.ended", "Ended"),
		["is mapped to status.over, which names no word"],
		{ [STATUS]: { ...MAP[STATUS], ending: "status.over" } },
	),
	plant(
		"a map row for a value the set does not hold",
		shows("ended", "status.ended", "Ended"),
		['maps "gone" of'],
		{ [STATUS]: { ...MAP[STATUS], gone: "status.ended" } },
	),
	plant(
		"an unused closed set does not require a page mark",
		shows("ended", "status.ended", "Ended"),
		[],
		MAP,
	),
	plant(
		"a second set shown with no map row",
		`${shows("ended", "status.ended", "Ended")}\n${shows("analytics", "status.ended", "Ended", CATEGORY)}`,
		['the value "analytics" of the set', 'the value "databases" of the set'],
		MAP,
	),
];
