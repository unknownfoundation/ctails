import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildPlayElement,
	readBoardPanel,
	readPreviousBoardState,
	readSeatId,
	readTableCover,
	readTablePhase,
	readTurnSeat,
} from "../../../../../../src/cloudforest/features/table/adapters/table-elements.mjs";

it("reads the current table and turn from the rendered elements", () => {
	const first = { dataset: { seat: "1" } };
	const turn = { dataset: { seat: "2" } };
	const board = {
		dataset: { gameState: "playing", state: "open", cover: "pause" },
	};
	const panel = {};
	const findElement = (selector, root) => {
		if (selector === ".seat.is-turn" && root === board) return turn;
		if (selector === ".game-panel-flash" && root === board) return panel;
	};
	assert.equal(readTurnSeat(board, findElement, [first, turn]), turn);
	assert.equal(
		readTurnSeat(board, () => undefined, [first, turn]),
		first,
	);
	assert.equal(readSeatId(turn), "2");
	assert.equal(readBoardPanel(board, findElement, "flash"), panel);
	assert.equal(readTablePhase(board), "open");
	assert.equal(readTableCover(board), "pause");
	assert.deepEqual(
		readPreviousBoardState(board, {
			activeElement: { dataset: { move: "pick" } },
		}),
		{ state: "playing", move: "pick" },
	);
});

it("constructs an element and supplies its class and text", () => {
	const page = { createElement: (tag) => ({ tag }) };
	assert.deepEqual(
		buildPlayElement({ page, tag: "span", className: "score", text: "0" }),
		{ tag: "span", className: "score", textContent: "0" },
	);
	assert.deepEqual(
		buildPlayElement({ page, tag: "div", className: "centre" }),
		{ tag: "div", className: "centre" },
	);
});
