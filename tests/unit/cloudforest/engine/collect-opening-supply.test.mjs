import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCollectOpeningSupply,
	listCollectIcons,
} from "../../../../src/cloudforest/engine/collect-opening-supply.mjs";

const rule = {
	entryCopies: 2,
	jokerCount: 1,
	spareCardsPerSeat: 1,
	handSize: 3,
	restrictOpeningHand: true,
};

it("lists each available service icon once in service order", () => {
	assert.deepEqual(
		listCollectIcons([
			{ service: "s3", hasServiceIcon: true },
			{ service: "hidden", hasServiceIcon: false },
			{ service: "ec2", hasServiceIcon: true },
			{ service: "s3", hasServiceIcon: true },
		]),
		["ec2", "s3"],
	);
});

it("refuses a list when the pool has fewer icons than its entries", () => {
	assert.equal(
		buildCollectOpeningSupply({ icons: ["a"], seats: 2, entries: 2, rule }),
		null,
	);
});

it("deals a full list when the pool has exactly as many icons as entries", () => {
	assert.deepEqual(
		buildCollectOpeningSupply({
			icons: ["a", "b"],
			seats: 2,
			entries: 2,
			rule,
		}),
		{
			lists: [
				["a", "b"],
				["a", "b"],
			],
			spares: [],
			needsMoreSpares: true,
		},
	);
});

it("cycles through the supplied icon order across seats", () => {
	assert.deepEqual(
		buildCollectOpeningSupply({
			icons: ["a", "b", "c"],
			seats: 2,
			entries: 2,
			rule,
		}),
		{
			lists: [
				["a", "b"],
				["c", "a"],
			],
			spares: [],
			needsMoreSpares: true,
		},
	);
});

it("keeps the unused services available as spares", () => {
	assert.deepEqual(
		buildCollectOpeningSupply({
			icons: ["a", "b", "c", "d", "e", "f"],
			seats: 2,
			entries: 2,
			rule,
		}),
		{
			lists: [
				["a", "b"],
				["c", "d"],
			],
			spares: ["e", "f"],
			needsMoreSpares: false,
		},
	);
});
