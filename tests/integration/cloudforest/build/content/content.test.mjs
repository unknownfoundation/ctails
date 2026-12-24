// Cloud Forest contract cases for content.
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	readForest,
	configuredSeats,
	findAskedSeat as asked,
	findPlayedCard as played,
	findTableCard as tableCard,
	buildAssembledCard as wholeCard,
} from "../../../../../src/cloudforest/build/content/content.mjs";
import { tableSetup } from "../../../../support/cloudforest/build-markup.mjs";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../../src/shared/build/html.mjs";
import { compareAsText } from "../../../../support/compare-as-text.mjs";

const AMAZON_AWS_PATTERN = /^(?:Amazon|AWS) /;

startPageInputs();
describe("Forest content", () => {
	it("the sample table names its areas, asks the next seat and joins a played card to its rank and service", () => {
		const chips = [...listMarkupNodes(parseHtml(tableSetup()))].filter(
			(node) => node.attributes?.["data-area"],
		);
		const all = chips.find((chip) => chip.attributes["data-area"] === "all");
		const areas = chips.filter((chip) => chip !== all);
		const { parts } = readForest();
		assert.deepEqual(
			areas.map((chip) => chip.attributes["data-area"]),
			parts.map((part) => part.id),
		);
		assert.equal(
			[...listMarkupNodes(all)].some((node) => node.attributes?.class === "n"),
			false,
		);
		assert.equal(asked(), configuredSeats[1]);
		const queen = wholeCard(tableCard(played("queen")));
		assert.equal(queen.id, "s3-what-q");
		assert.equal(queen.svc.id, "amazon-s3");
		assert.equal(queen.height, "court");
	});
	it("dealt records retain their area, rank, clue and strip rules when read with their printed faces", () => {
		const { cards, parts, pages, names, nameLimit } = readForest();
		assert.ok(parts.length);
		assert.ok(parts.every((p) => p.cards.every((c) => c.area === p.id)));
		assert.deepEqual(
			parts.flatMap((part) => part.cards.map((card) => card.id)).sort(),
			cards.map((card) => card.id).sort(),
		);
		assert.ok(
			Object.isFrozen(cards) &&
				cards.every(
					(card) => Object.isFrozen(card) && Object.isFrozen(card.wrong),
				),
		);
		assert.equal(
			parts[0].cards[0],
			cards.find((card) => card.area === parts[0].id),
		);
		assert.equal(nameLimit, 14);
		assert.ok(names.every((name) => [...name].length <= nameLimit));
		assert.ok(names.includes("Closure"));
		assert.deepEqual(
			[...new Set(cards.map((card) => card.kind))].sort(compareAsText),
			["how", "what", "when", "which"],
		);
		assert.ok(cards.some((card) => card.rank === "A"));
		for (const field of ["hasClue", "stripHidden"])
			assert.deepEqual(
				new Set(cards.map((card) => card[field])),
				new Set([true, false]),
			);
		for (const c of cards) {
			const p = pages[c.id];
			assert.equal(c.hasClue, Boolean(p.prompt.clue));
			assert.equal(
				c.stripHidden,
				[p.service.name, p.service.short_name].includes(p.answer.text),
			);
			assert.equal(
				p.stripIconOnly,
				[
					...(p.service.short_name ?? p.service.name).replace(
						AMAZON_AWS_PATTERN,
						"",
					),
				].length > 12,
			);
			assert.ok(p.prompt.ask && p.thread.length && p.explanation);
		}
	});
	it("reads the prepared places with a count and a first face for each occupied suit and rank", () => {
		const { cards, places } = readForest();
		assert.equal(places.length, 52);
		assert.equal(
			places.reduce((count, place) => count + place.count, 0),
			cards.length,
		);
		const byId = new Map(cards.map((card) => [card.id, card]));
		for (const { suit, rank, count, first } of places) {
			if (count === 0) assert.equal(first, null);
			else
				assert.deepEqual(
					[byId.get(first).suit, byId.get(first).rank],
					[suit, rank],
				);
		}
	});
});
