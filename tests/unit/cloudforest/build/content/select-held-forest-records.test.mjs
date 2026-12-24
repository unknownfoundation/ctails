// Every deck and setup record Forest reads is checked against its schema, and a record that fails, or that refers to one left out, is left out.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFixtureProductRecord } from "../../../../../scripts/shared/testing/roots.mjs";
import { selectHeldForestRecords } from "../../../../../src/cloudforest/build/content/select-held-forest-records.mjs";
import siteSettings from "../../../../../src/cloudforest/config/site.mjs";

const RULES_BOOK_JSON_PATTERN = /rules\/book\.json/;

const readData = (name) =>
	readFixtureProductRecord("cloudforest", `${name}.json`);

const select = (changes = {}) => {
	const report = { leftOut: [] };
	const held = selectHeldForestRecords({
		readRecord: (name) => {
			const record = readData(name);
			return Object.hasOwn(changes, name) ? changes[name](record) : record;
		},
		readSchema: (name) =>
			readFixtureProductRecord("cloudforest", `${name}.json`, name),
		wrongChoiceCount: siteSettings.wrongChoiceCount,
		report,
	});
	return { held, report };
};

const listFiles = ({ leftOut }) => leftOut.map(({ file }) => file);

const whole = select();

const changeRecord = (recordId, change) => (records) =>
	records.map((record) => (record.id === recordId ? change(record) : record));

const holdsCard = (held, id) => held.cards.some((card) => card.id === id);

describe("the records Forest holds", () => {
	it("leaves nothing out of the data as it stands", () => {
		assert.deepEqual(whole.report.leftOut, []);
		assert.equal(whole.held.areas.length, readData("deck/areas").length);
	});

	it("keeps a page with a lawful blank service name and reports only the name-bearing part", () => {
		const page = whole.held.pages[0];
		const { held, report } = select({
			"deck/pages": changeRecord(page.id, (row) => ({
				...row,
				service: { ...row.service, name: "" },
			})),
		});
		assert.equal(held.pages.length, whole.held.pages.length);
		assert.equal(held.cards.length, whole.held.cards.length);
		assert.deepEqual(held.pages.find(({ id }) => id === page.id).service, {
			...page.service,
			name: "",
		});
		assert.deepEqual(report.leftOut, [
			{
				file: "deck/pages.json.service.name",
				id: page.id,
				error: "Blank service name; name-bearing display left out",
			},
		]);
	});

	for (const [field, label, changed] of [
		[
			"choiceVersion",
			"choiceVersion",
			{
				choiceVersion: 999,
				right: ["a", "b"],
				wrong: ["c", "d"],
				choiceLabels: { a: "A", b: "B", c: "C", d: "D" },
			},
		],
		["right", "right", { right: [] }],
		["wrong", "wrong", { wrong: [] }],
		["choiceLabels", "choiceLabels", { choiceLabels: {} }],
		["rests_on", "rests_on with a blank pointer", { rests_on: [""] }],
		[
			"rests_on",
			"rests_on with a duplicate pointer",
			{ rests_on: ["source", "source"] },
		],
	]) {
		it(`leaves an unplayable ${label} card out of the deck while its area stays`, () => {
			const card = whole.held.cards[0];
			const { held, report } = select({
				"deck/cards": changeRecord(card.id, (row) => ({ ...row, ...changed })),
			});
			assert.equal(held.cards.length, whole.held.cards.length - 1);
			assert.equal(holdsCard(held, card.id), false);
			assert.equal(held.areas.length, whole.held.areas.length);
			assert.equal(
				held.areas.find(({ id }) => id === card.area).cards.includes(card.id),
				false,
			);
			assert.ok(
				report.leftOut.some(
					({ id, error }) => id === `card ${card.id}` && error?.includes(field),
				),
			);
		});
	}

	it("leaves every card with a duplicated identity out of play", () => {
		const card = whole.held.cards[0];
		const { held, report } = select({
			"deck/cards": (cards) => [...cards, { ...card }],
		});
		assert.equal(held.cards.length, whole.held.cards.length - 1);
		assert.equal(holdsCard(held, card.id), false);
		assert.equal(
			report.leftOut.filter(
				({ id, error }) =>
					id === `card ${card.id}` && error?.includes("duplicate"),
			).length,
			2,
		);
	});

	it("a blank card identity is unplayable even if a page has that same identity", () => {
		const card = whole.held.cards[0];
		const { held, report } = select({
			"deck/cards": (cards) =>
				cards.map((row) => (row.id === card.id ? { ...row, id: "" } : row)),
			"deck/pages": (pages) =>
				pages.map((row) => (row.id === card.id ? { ...row, id: "" } : row)),
		});
		assert.equal(
			held.cards.some(({ id }) => id === ""),
			false,
		);
		assert.ok(
			report.leftOut.some(
				({ id, error }) => id === "card " && error?.includes("id"),
			),
		);
	});
});

describe("partial Forest data", () => {
	it("leaves a page with both prompt texts blank and the card that cannot be asked out of the deck", () => {
		const page = whole.held.pages[0];
		const { held, report } = select({
			"deck/pages": changeRecord(page.id, (row) => ({
				...row,
				prompt: { ask: "", clue: "" },
			})),
		});
		assert.equal(holdsCard(held, page.id), false);
		assert.equal(held.areas.length, whole.held.areas.length);
		assert.ok(
			report.leftOut.some(
				({ id, error }) =>
					id === `page ${page.id}` && error?.includes("prompt"),
			),
		);
	});

	it("keeps a lawful blank area name and ignores just its missing card reference", () => {
		const area = whole.held.areas[0];
		const { held, report } = select({
			"deck/areas": (areas) =>
				areas.map((row) =>
					row.id === area.id
						? { ...row, name: "", cards: [...row.cards, "absent-card"] }
						: row,
				),
		});
		assert.deepEqual(
			held.areas.find(({ id }) => id === area.id),
			{ ...area, name: "" },
		);
		assert.ok(
			report.leftOut.some(
				({ file, id }) => file === "deck/areas.json.name" && id === area.id,
			),
		);
		assert.ok(
			report.leftOut.some(
				({ file, id, followed }) =>
					file === "deck/areas.json.cards" &&
					id === area.id &&
					followed.includes("card absent-card"),
			),
		);
	});

	it("removes a blank name suggestion from the list without removing usable names", () => {
		const [, ...others] = whole.held.names;
		const { held, report } = select({
			"setup/names": (names) =>
				names.map((row, index) => (index === 0 ? { ...row, name: "" } : row)),
		});
		assert.deepEqual(held.names, others);
		assert.ok(
			report.leftOut.some(
				({ file, error }) =>
					file === "setup/names.json" && error?.includes("name"),
			),
		);
	});
});

describe("schema and reference failures", () => {
	it("leaves out an area record that lacks a required field, a place and a review place that lack one, and a name and an ask of the wrong type", () => {
		const { held, report } = select({
			"deck/areas": (areas) =>
				areas.map(({ name, ...area }, index) =>
					index === 0 ? area : { name, ...area },
				),
			"deck/places": (places) =>
				places.map(({ rank, ...place }, index) =>
					index === 0 ? place : { rank, ...place },
				),
			"deck/review": (review) => ({
				...review,
				places: review.places.map(({ suit, ...place }, index) =>
					index === 0 ? place : { suit, ...place },
				),
			}),
			"setup/names": (names) =>
				names.map((entry, index) =>
					index === 0 ? { ...entry, sourceIndex: "first" } : entry,
				),
			"setup/asks": (asks) =>
				asks.map((ask, index) =>
					index === 0 ? { ...ask, wordings: "one" } : ask,
				),
		});
		assert.equal(held.areas.length, whole.held.areas.length - 1);
		assert.ok(held.places.length < whole.held.places.length);
		assert.ok(held.review.places.length < whole.held.review.places.length);
		assert.equal(held.names.length, whole.held.names.length - 1);
		assert.equal(held.asks.length, whole.held.asks.length - 1);
		for (const file of [
			"deck/areas.json",
			"deck/places.json",
			"deck/review.json.places",
			"setup/names.json",
			"setup/asks.json",
		])
			assert.ok(listFiles(report).includes(file), file);
	});

	it("leaves out the card of an absent page and the place that begins with it but keeps the area's other cards", () => {
		const [place] = whole.held.places;
		const { held, report } = select({
			"deck/pages": (pages) => pages.filter(({ id }) => id !== place.first),
		});
		assert.equal(
			held.cards.some(({ id }) => id === place.first),
			false,
		);
		assert.equal(
			held.places.some(({ first }) => first === place.first),
			false,
		);
		assert.equal(
			held.areas.some(({ cards }) => cards.includes(place.first)),
			false,
		);
		assert.equal(held.areas.length, whole.held.areas.length);
		for (const file of [
			"deck/cards.json",
			"deck/places.json",
			"deck/areas.json.cards",
		])
			assert.ok(listFiles(report).includes(file), file);
	});

	it("stops at a rule book that fails its schema, which no record of a list can stand for", () => {
		assert.throws(
			() => select({ "rules/book": ({ games, ...book }) => book }),
			new RegExp(RULES_BOOK_JSON_PATTERN),
		);
	});

	it("leaves out a page that names a different service and the card that refers to it", () => {
		const card = whole.held.cards[0];
		const other = whole.held.pages.find(
			(page) => page.service.id !== card.service,
		);
		const { held, report } = select({
			"deck/pages": (pages) =>
				pages.map((page) =>
					page.id === card.id
						? { ...page, service: { ...page.service, id: other.service.id } }
						: page,
				),
		});
		assert.equal(
			held.pages.some(({ id }) => id === card.id),
			false,
		);
		assert.equal(holdsCard(held, card.id), false);
		const refused = report.leftOut.find(({ id }) => id === `page ${card.id}`);
		assert.ok(refused.error.includes("service"));
		assert.ok(refused.error.includes(card.service));
		assert.ok(refused.error.includes(other.service.id));
		assert.ok(
			report.leftOut.some(({ followed }) =>
				followed?.includes(`page ${card.id}`),
			),
		);
	});
});
