// The card an entry opens to says the scope and the note as the register gives them.
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
	parse,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { GROUP_AHEAD as STATE_AHEAD } from "../../../src/cloudsunset/consts/register-vocabulary.mjs";
import { renderEntryCard as renderCard } from "../../../src/cloudsunset/pages/render-entry-card.mjs";

const app = new URL("../../../src/cloudsunset/", import.meta.url);
const read = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, app)), "utf8");
const elements = (node) =>
	[...listMarkupNodes(node)].filter((child) => child.type === "element");
const built = elements(parse(read("../../dist/cloudsunset/index.html")));
const cardOf = (id) =>
	built.find((node) => node.attributes.id === id + "-card");
const records = ["entries", "versions"].flatMap((name) =>
	JSON.parse(read("../../data/cloudsunset/register/" + name + ".json")),
);
const scopeTagOf = (card) =>
	elements(card).find((node) => node.attributes.class === "scope-tag");
const noteOf = (card) =>
	elements(card).find((node) => node.attributes.class === "card-note");
// a day spelt out in a note: the month in full before the day and the year
const LONG_DAY =
	/\b(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}\b/;
const WRITTEN_DAY =
	/\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}\b/;

// a retirement made up for the card: only what a test names differs
function entry(fields = {}) {
	const record = {
		name: "Amazon Madeup",
		category: null,
		scope: "service",
		summary: null,
		stands_on: "page",
		replacement_status: "not-recorded",
		replacement: null,
		key_day: null,
		key_day_kind: "ends",
		announced: null,
		closed_to_new: null,
		ends: null,
		page: null,
		page_role: null,
		guide: null,
		listed_on: null,
		support_page: null,
		announcement: null,
		related_announcement: null,
		...fields,
	};
	return {
		id: "madeup",
		ref: "cloudsunset/register.json#retirements[id=madeup]",
		kind: "entry",
		card: null,
		note: null,
		record,
	};
}

describe("the card of an entry", () => {
	it("shows the wording of a service for the entry whose scope the register gives as the service, with the note as the register gives it", () => {
		const pinpoint = records.find(({ id }) => id === "pinpoint");
		assert.equal(pinpoint.record.scope, "service");
		const card = cardOf("pinpoint");
		assert.equal(scopeTagOf(card), undefined, "a service has no scope tag");
		assert.equal(readTextContent(noteOf(card)), pinpoint.note.text);
		assert.match(
			readTextContent(noteOf(card)),
			/^Amazon Pinpoint’s engagement tools ended\./,
		);
	});

	it("tells a feature and a Region apart from a service by a scope tag beside it", () => {
		assert.equal(
			readTextContent(
				scopeTagOf(parse(renderCard(entry({ scope: "feature" }), STATE_AHEAD))),
			),
			"One feature ends. The service stays.",
		);
		assert.equal(
			readTextContent(
				scopeTagOf(parse(renderCard(entry({ scope: "region" }), STATE_AHEAD))),
			),
			"In some Regions",
		);
		assert.equal(
			scopeTagOf(parse(renderCard(entry({ scope: "service" }), STATE_AHEAD))),
			undefined,
		);
	});

	it("writes the days of a note in the one form, the day, the short month and the year", () => {
		const notes = records
			.filter(({ note }) => note)
			.map(({ id, note }) => [
				id,
				readTextContent(noteOf(cardOf(id))),
				note.text,
			]);
		assert.equal(notes.length, 37, "the notes of the register were examined");
		for (const [id, shown, given] of notes) {
			assert.equal(shown, given, id);
			assert.doesNotMatch(shown, LONG_DAY, id);
		}
		const lambda = notes.find(([id]) => id === "lambda-java11");
		assert.match(lambda[1], WRITTEN_DAY);
	});
});
