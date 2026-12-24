// Exercise prepared ranks through printed faces.
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import deck from "../../../../../src/cloudforest/config/deck.mjs";
import { buildRankFactsFromBands as ranksFromBands } from "../../../../../src/cloudforest/engine/deck/deck-vocabulary.mjs";
import { readForest } from "../../../../../src/cloudforest/build/content/content.mjs";
import { buildPrintedCard as printedCard } from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { card as paintCard } from "../../../../support/cloudforest/build-markup.mjs";
import { buildAreaCardRecords } from "../../../../../src/cloudforest/build/content/game-data.mjs";

const RANK_BANDS_ASSIGNMENT_PATTERN = /rank.bands|rank assignment/i;
const DATA_BAND_HALF_PATTERN = /data-band="half"/;
const RANK_BANDS_MUST_ASSIGN_PATTERN =
	/Rank bands must assign each known rank once/;

startPageInputs();

const DECK = readForest();
const BANDS = [
	{ band: "low", ranks: ["2", "3", "4", "5"] },
	{ band: "middle", ranks: ["6", "7", "8", "9", "10"] },
	{ band: "court", ranks: ["J", "Q", "K"] },
	{ band: "ace", ranks: ["A"] },
];

describe("Cloud Forest source ranks", () => {
	it("every prepared rank has its gameplay band and the same face uses its configured print treatment", () => {
		const expected = new Map(
			BANDS.flatMap(({ band, ranks }) => ranks.map((rank) => [rank, band])),
		);
		assert.deepEqual(
			new Set(DECK.cards.map((card) => card.rank)),
			new Set(expected.keys()),
		);
		for (const { id, rank, band } of DECK.cards)
			assert.equal(band, expected.get(rank), id);
		const queen = DECK.cards.find((card) => card.rank === "Q");
		const face = printedCard(queen.id);
		assert.equal(face.band, "court");
		assert.equal(face.print, "half");
		assert.match(paintCard(face), DATA_BAND_HALF_PATTERN);
	});

	it("a missing or duplicate rank assignment is refused", () => {
		assert.throws(
			() => ranksFromBands([], deck),
			new RegExp(RANK_BANDS_MUST_ASSIGN_PATTERN),
		);
		for (const replacement of [
			["J", "Q"],
			["J", "Q", "Q"],
			["J", "Q", "L"],
		]) {
			const invalid = BANDS.map(({ band, ranks }) => ({
				band,
				ranks: band === "court" ? replacement : ranks,
			}));
			assert.throws(
				() => ranksFromBands(invalid, deck),
				new RegExp(RANK_BANDS_ASSIGNMENT_PATTERN),
			);
		}
	});

	it("the prepared card and area-part record carry one rank and one print treatment", () => {
		const rows = DECK.parts[0].cards;
		for (const record of [...rows, ...buildAreaCardRecords(rows)]) {
			for (const field of ["toldRank", "toldSuit", "faceBand"])
				assert.equal(Object.hasOwn(record, field), false, field);
		}
		const printed = buildAreaCardRecords(rows)[0];
		assert.equal(printed.band, rows[0].band);
		assert.equal(printed.print, printedCard(printed.id).print);
	});
});
