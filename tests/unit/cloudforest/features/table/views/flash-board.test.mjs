// The board keeps the spent slot in its original place with its card turned over.

import assert from "node:assert/strict";
import { it } from "node:test";
import { renderFlashBoard } from "../../../../../../src/cloudforest/features/table/views/flash-board.mjs";
import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";

const DATA_CARD_SLOT_RECORD_PATTERN =
	/data-card="slot" data-record-id="q" data-answered><span class="card-back"/;

const CLASS_RANK_WORTH_PATTERN = /class="rank worth"/;

it("keeps an answered board place and covers the face", () => {
	const board = renderFlashBoard({
		slots: [
			{
				id: "slot",
				record: {
					id: "q",
					face: '<b class="rank">R</b>',
					flashFace: '<b class="rank worth">10</b>',
				},
				area: "Storage",
				worth: 10,
				spent: true,
			},
		],
		state: "pick",
		showQuestion: false,
		captions: true,
		escape: String,
		formatWord: (key) => key,
	});
	assert.match(board.html, DATA_CARD_SLOT_RECORD_PATTERN);
	assert.doesNotMatch(board.html, CLASS_RANK_WORTH_PATTERN);
});

{
	const read = readOwnedSource;

	it("Flash’s kinds wear the suit of their colour: what a cone, how a leaf, when an acorn, which a mushroom", () => {
		const sprite = read("assets/drawings/sprite.svg");
		for (const [kind, suit] of [
			["what", "cone"],
			["how", "leaf"],
			["when", "acorn"],
			["which", "mushroom"],
		]) {
			assert.match(
				sprite,
				new RegExp(
					'<symbol id="suit-' +
						kind +
						'" viewBox="0 0 24 24"><use href="#suit-' +
						suit +
						'"/></symbol>',
				),
				kind,
			);
		}
		const css = read("features/table/views/card.css");
		for (const [kind, suit] of [
			["what", "cone"],
			["how", "leaf"],
			["when", "acorn"],
			["which", "mushroom"],
		]) {
			assert.match(
				css,
				new RegExp(
					'\\[data-suit="' +
						suit +
						'"\\] \\{ --suit-frame: var\\(--' +
						kind +
						"\\);",
				),
				suit,
			);
		}
	});
}
