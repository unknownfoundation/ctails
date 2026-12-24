// Every deck and setup record Forest reads is checked against its schema, and a record that fails, or that refers to one left out, is left out.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { selectHeldForestRecords } from "../../../../../src/cloudforest/build/content/select-held-forest-records.mjs";
import { ROOT } from "../../../../../scripts/shared/testing/roots.mjs";

const RULES_BOOK_JSON_PATTERN = /rules\/book\.json/;

const DATA = join(ROOT, "data/cloudforest");
const readData = (name) =>
	JSON.parse(readFileSync(join(DATA, `${name}.json`), "utf8"));

const select = (changes = {}) => {
	const report = { leftOut: [] };
	const held = selectHeldForestRecords({
		readRecord: (name) => {
			const record = readData(name);
			return Object.hasOwn(changes, name) ? changes[name](record) : record;
		},
		readSchema: readData,
		report,
	});
	return { held, report };
};
const listFiles = ({ leftOut }) => leftOut.map(({ file }) => file);

describe("the records Forest holds", () => {
	const whole = select();

	it("leaves nothing out of the data as it stands", () => {
		assert.deepEqual(whole.report.leftOut, []);
		assert.equal(whole.held.areas.length, readData("deck/areas").length);
	});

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

	it("leaves out the card of a page that fails, the area that lists the card, and the place that begins with the card", () => {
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
		assert.ok(held.areas.length < whole.held.areas.length);
		for (const file of [
			"deck/cards.json",
			"deck/places.json",
			"deck/areas.json",
		])
			assert.ok(listFiles(report).includes(file), file);
	});

	it("stops at a rule book that fails its schema, which no record of a list can stand for", () => {
		assert.throws(
			() => select({ "rules/book": ({ games, ...book }) => book }),
			new RegExp(RULES_BOOK_JSON_PATTERN),
		);
	});
});
