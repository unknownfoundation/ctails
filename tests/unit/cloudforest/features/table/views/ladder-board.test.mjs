// A question is only drawn when the board is given one.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderLadderBoard } from "../../../../../../src/cloudforest/features/table/views/ladder-board.mjs";

it("draws no question for a board supplied without one", () => {
	const board = renderLadderBoard({ state: "pick", showQuestion: false });
	assert.deepEqual(board, { state: "pick", html: "" });
});
