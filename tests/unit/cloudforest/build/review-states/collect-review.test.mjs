// The gallery picker keeps a list card and Joker in hand when a neutral card can be played.
import assert from "node:assert/strict";
import { it } from "node:test";
import { findSpareCard } from "../../../../../src/cloudforest/build/review-states/collect-review.mjs";

it("selects the available neutral card ahead of a listed service and Joker", () => {
	const plays = [{ id: "needed" }, { id: "joker" }, { id: "spare" }];
	const table = {
		turnSeat: "a",
		collect: { aims: { a: ["s3"] } },
		cardPlaces: {
			needed: { kind: "number", service: "s3" },
			joker: { kind: "joker" },
			spare: { kind: "number", service: "ebs" },
		},
	};
	assert.equal(findSpareCard(table, plays), plays[2]);
});
