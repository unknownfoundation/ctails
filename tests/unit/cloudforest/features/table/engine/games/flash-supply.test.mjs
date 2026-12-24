// reserves an ace before the next board if one can still be held.
import assert from "node:assert/strict";
import { it } from "node:test";
import { selectFlashBoardQuestions } from "../../../../../../../src/cloudforest/features/table/engine/games/flash-supply.mjs";

it("reserves an ace before the next board if one can still be held", () => {
	const ordered = ["low-a", "ace-a", "ace-b", "low-b"];
	const band = (id) => ({ band: id.split("-")[0] });
	assert.deepEqual(
		selectFlashBoardQuestions({
			ordered,
			offset: 0,
			size: 2,
			laterBoards: 1,
			hardPlaces: 1,
			card: band,
		}),
		{
			questions: ["ace-a", "low-a"],
			ordered: ["ace-a", "low-a", "ace-b", "low-b"],
		},
	);
	assert.deepEqual(ordered, ["low-a", "ace-a", "ace-b", "low-b"]);
});
