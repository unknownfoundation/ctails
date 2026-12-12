// Unit tests of the journal of changes: its rows, and the file that holds them. Claims, from the rule of the journal (a
// row for every visible change: the site, the screen, what changed, the kind, was, is, why, and the frames before and
// after at 360 and 1440):
//   2. The site, the screen, what and why are each a text that is not empty; the kind is added, removed or changed; a
//      field that fails is refused by its name.
//   3. An added row has no `was` and has an `is`; a removed row has a `was` and no `is`; a changed row has both.
//   4. Only a removed row names a removal (the number of an item of the list of allowed removals); a removed row may
//      stand without one (the page of the journal marks it); any other kind that names one is refused.
//   5. The id of a row is its site's name and its number in the journal, the number one above the highest number among
//      that site's ids (1 where there is none), written with three digits; another site's rows do not count, and a row
//      taken out never lets a later id repeat one that is there.
//   6. The frames of a row are the files `frames/<id>-<before|after>-<width>.png` at 360 and 1440; an added row has
//      none before, since nothing was there to take, and a removed row has none after.
//   7. A screen is a state's address: the `page` and the `state` of a state of the site's pages.json put together.
//   8. A journal file is a JSON list of rows; text that is not JSON, not a list, or holds a row that breaks the rules
//      is refused, naming the row's place; an entry that is no object is refused alike; the empty list is a journal.
//   9. Adding a row gives a new list and leaves the list it was given as it was; the file text ends in a newline and
//      reads back to the same rows.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	JournalError,
	appendRow,
	findState,
	makeRow,
	parseJournal,
	serializeJournal,
} from "../../../scripts/changes/journal.mjs";

const SOUP = "cloudsoup";
const FOREST = "cloudforest";
const SCREEN = "cloudsoup/storage/index.html?q=s3";
const FIRST_ID = "cloudsoup-001";
const SECOND_ID = "cloudsoup-002";
const TENTH_ID = "cloudsoup-010";
const FOREST_FIRST_ID = "cloudforest-001";
const NINE_ROWS = 9;
const ROW_FIELDS = [
	"id",
	"site",
	"screen",
	"what",
	"kind",
	"was",
	"is",
	"why",
	"removal",
	"frames",
];

const changed = (overrides = {}) => ({
	site: SOUP,
	screen: SCREEN,
	what: "the count of the results",
	kind: "changed",
	was: "3 results",
	is: "4 results",
	why: "areas/*.services",
	removal: null,
	...overrides,
});
const added = (overrides = {}) =>
	changed({ kind: "added", was: null, ...overrides });
const removed = (overrides = {}) =>
	changed({ kind: "removed", is: null, removal: 7, ...overrides });
const rowsOf = (site, count) =>
	Array.from({ length: count }, (_, index) => ({
		...makeRow(changed({ site }), []),
		id: `${site}-${String(index + 1).padStart(3, "0")}`,
	}));

describe("the journal of changes", () => {
	it("a row holds its id, site, screen, what, kind, was, is, why, removal and frames, and nothing else", () => {
		const row = makeRow(changed(), []);
		assert.deepEqual(Object.keys(row), ROW_FIELDS);
		assert.equal(row.site, SOUP);
		assert.equal(row.screen, SCREEN);
		assert.equal(row.why, "areas/*.services");
	});

	for (const field of ["site", "screen", "what", "why"]) {
		it(`a row with no ${field}, or a ${field} that is empty, is refused naming ${field}`, () => {
			assert.throws(() => makeRow(changed({ [field]: "" }), []), {
				name: "JournalError",
				message: new RegExp(`"${field}"`),
			});
			assert.throws(() => makeRow(changed({ [field]: undefined }), []), {
				name: "JournalError",
				message: new RegExp(`"${field}"`),
			});
		});
	}

	it("a kind other than added, removed or changed is refused naming kind", () => {
		assert.throws(() => makeRow(changed({ kind: "moved" }), []), {
			name: "JournalError",
			message: /"kind"/,
		});
	});

	it("an added row has an is and no was; one with a was, or without an is, is refused", () => {
		assert.equal(makeRow(added(), []).was, null);
		assert.throws(() => makeRow(added({ was: "something" }), []), {
			name: "JournalError",
			message: /"was"/,
		});
		assert.throws(() => makeRow(added({ is: null }), []), {
			name: "JournalError",
			message: /"is"/,
		});
	});

	it("a removed row has a was and no is; one with an is, or without a was, is refused", () => {
		assert.equal(makeRow(removed(), []).is, null);
		assert.throws(() => makeRow(removed({ is: "something" }), []), {
			name: "JournalError",
			message: /"is"/,
		});
		assert.throws(() => makeRow(removed({ was: null }), []), {
			name: "JournalError",
			message: /"was"/,
		});
	});

	it("a changed row has both a was and an is; one without either is refused", () => {
		assert.throws(() => makeRow(changed({ was: null }), []), {
			name: "JournalError",
			message: /"was"/,
		});
		assert.throws(() => makeRow(changed({ is: null }), []), {
			name: "JournalError",
			message: /"is"/,
		});
	});

	it("a removed row names its removal, or stands without one; a row of another kind that names one is refused", () => {
		assert.equal(makeRow(removed(), []).removal, 7);
		assert.equal(makeRow(removed({ removal: null }), []).removal, null);
		assert.throws(() => makeRow(changed({ removal: 7 }), []), {
			name: "JournalError",
			message: /"removal"/,
		});
		assert.throws(() => makeRow(added({ removal: 7 }), []), {
			name: "JournalError",
			message: /"removal"/,
		});
	});

	it("a removal that is no whole number of at least one is refused", () => {
		assert.throws(() => makeRow(removed({ removal: 0 }), []), {
			name: "JournalError",
			message: /"removal"/,
		});
		assert.throws(() => makeRow(removed({ removal: "seven" }), []), {
			name: "JournalError",
			message: /"removal"/,
		});
		assert.throws(() => makeRow(removed({ removal: 1.5 }), []), {
			name: "JournalError",
			message: /"removal"/,
		});
		assert.equal(makeRow(removed({ removal: 1 }), []).removal, 1);
	});

	it("the first row of a site is numbered 001, the next 002, and the tenth 010", () => {
		assert.equal(makeRow(changed(), []).id, FIRST_ID);
		assert.equal(makeRow(changed(), rowsOf(SOUP, 1)).id, SECOND_ID);
		assert.equal(makeRow(changed(), rowsOf(SOUP, NINE_ROWS)).id, TENTH_ID);
	});

	it("the number is one above the highest number the site has, so a row taken out never lets an id repeat one that is there", () => {
		const only = (id) => ({ ...makeRow(changed(), []), id });
		assert.equal(
			makeRow(changed(), [only("cloudsoup-002")]).id,
			"cloudsoup-003",
		);
		assert.equal(
			makeRow(changed(), [only("cloudsoup-001"), only("cloudsoup-003")]).id,
			"cloudsoup-004",
		);
		assert.equal(makeRow(changed(), [only("cloudsoup-009")]).id, TENTH_ID);
	});

	it("an id of the site that is no number (cloudsoup-x) does not count", () => {
		const odd = { ...makeRow(changed(), []), id: "cloudsoup-x" };
		assert.equal(makeRow(changed(), [odd]).id, FIRST_ID);
	});

	it("the rows of another site do not count toward a site's number", () => {
		const rows = [...rowsOf(FOREST, NINE_ROWS), ...rowsOf(SOUP, 1)];
		assert.equal(makeRow(changed(), rows).id, SECOND_ID);
		assert.equal(makeRow(changed({ site: FOREST }), []).id, FOREST_FIRST_ID);
	});

	it("the frames of a changed row are before and after at 360 and 1440, in frames/<id>-<side>-<width>.png", () => {
		const { frames } = makeRow(changed(), []);
		assert.deepEqual(frames, {
			before: {
				360: `frames/${FIRST_ID}-before-360.png`,
				1440: `frames/${FIRST_ID}-before-1440.png`,
			},
			after: {
				360: `frames/${FIRST_ID}-after-360.png`,
				1440: `frames/${FIRST_ID}-after-1440.png`,
			},
		});
	});

	it("an added row has no frames before, and a removed row none after", () => {
		assert.equal(makeRow(added(), []).frames.before, null);
		assert.equal(
			makeRow(added(), []).frames.after[360],
			`frames/${FIRST_ID}-after-360.png`,
		);
		assert.equal(makeRow(removed(), []).frames.after, null);
		assert.equal(
			makeRow(removed(), []).frames.before[1440],
			`frames/${FIRST_ID}-before-1440.png`,
		);
	});

	it("a screen is the page and the state of a state of the registry put together; any other address is none", () => {
		const registry = {
			states: [
				{ page: "cloudsoup/storage/index.html", state: "" },
				{ page: "cloudsoup/storage/index.html", state: "?q=s3" },
				{ page: "cloudsoup/index.html", state: "?q=s3" },
			],
		};
		assert.equal(findState(registry, SCREEN).state, "?q=s3");
		assert.equal(
			findState(registry, SCREEN).page,
			"cloudsoup/storage/index.html",
		);
		assert.equal(findState(registry, "cloudsoup/storage/index.html").state, "");
		assert.equal(
			findState(registry, "cloudsoup/storage/index.html?q=ebs"),
			null,
		);
		assert.equal(findState(registry, "cloudsoup/storage/index.html?q"), null);
	});

	it("a journal text is a JSON list of rows, read back in the order it was written", () => {
		const first = makeRow(changed(), []);
		const second = makeRow(added(), [first]);
		const rows = parseJournal(serializeJournal([first, second]));
		assert.deepEqual(
			rows.map((row) => row.id),
			[FIRST_ID, SECOND_ID],
		);
		assert.deepEqual(rows[1], second);
	});

	it("the empty list is a journal, and the text of a journal ends in a newline", () => {
		assert.deepEqual(parseJournal("[]"), []);
		assert.equal(serializeJournal([]).endsWith("\n"), true);
		assert.equal(
			serializeJournal([makeRow(changed(), [])]).endsWith("\n"),
			true,
		);
	});

	it("text that is not JSON, or is JSON but not a list, is refused", () => {
		assert.throws(() => parseJournal("{ not json"), {
			name: "JournalError",
			message: /JSON/,
		});
		assert.throws(() => parseJournal('{"rows": []}'), {
			name: "JournalError",
			message: /list/,
		});
	});

	it("a row of the file that breaks a rule is refused naming its place and its field", () => {
		const good = makeRow(changed(), []);
		const bad = { ...makeRow(changed(), [good]), kind: "moved" };
		assert.throws(() => parseJournal(JSON.stringify([good, bad])), {
			name: "JournalError",
			message: /row 2.*"kind"/s,
		});
	});

	it("a row whose frames are not the ones its id and kind give is refused", () => {
		const row = makeRow(changed(), []);
		const wrong = { ...row, frames: { ...row.frames, before: null } };
		assert.throws(() => parseJournal(JSON.stringify([wrong])), {
			name: "JournalError",
			message: /"frames"/,
		});
	});

	it("an entry of the list that is no object (a number, a list, null) is refused naming its place", () => {
		for (const entry of [7, [], null, "text"]) {
			assert.throws(() => parseJournal(JSON.stringify([entry])), {
				name: "JournalError",
				message: /row 1: is no object/,
			});
		}
	});

	it("a row with a field the journal does not hold is refused", () => {
		const row = { ...makeRow(changed(), []), extra: "x" };
		assert.throws(() => parseJournal(JSON.stringify([row])), {
			name: "JournalError",
			message: /"extra"/,
		});
	});

	it("two rows of one id are refused", () => {
		const row = makeRow(changed(), []);
		assert.throws(() => parseJournal(JSON.stringify([row, row])), {
			name: "JournalError",
			message: /twice/,
		});
	});

	it("adding a row gives a new list with the row last, and leaves the list given as it was", () => {
		const first = makeRow(changed(), []);
		const rows = [first];
		const before = JSON.stringify(rows);
		const second = makeRow(added(), rows);
		const after = appendRow(rows, second);
		assert.equal(JSON.stringify(rows), before);
		assert.equal(after.length, 2);
		assert.equal(after[1].id, SECOND_ID);
		assert.notEqual(after, rows);
	});

	it("a JournalError is an Error", () => {
		assert.ok(new JournalError("x") instanceof Error);
	});
});
