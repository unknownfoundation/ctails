import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCollectOpeningSupply,
	calculateCollectDeckCounts,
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

it("accepts only the saved full spare hands when list overlap limits an opening deal", () => {
	assert.deepEqual(
		calculateCollectDeckCounts(rule, [
			["a", "b"],
			["a", "c"],
		]),
		[15],
	);
});

it("accepts both saved and current counts when a restricted opening has enough spares", () => {
	assert.deepEqual(
		calculateCollectDeckCounts({ ...rule, spareCardsPerSeat: 2 }, [
			["a", "b"],
			["a", "c"],
		]),
		[13, 15],
	);
});

it("uses the current spare count when the seats' lists are disjoint", () => {
	assert.deepEqual(
		calculateCollectDeckCounts(rule, [
			["a", "b"],
			["c", "d"],
		]),
		[11],
	);
});

it("uses the current spare count for an unrestricted opening even when lists overlap", () => {
	assert.deepEqual(
		calculateCollectDeckCounts({ ...rule, restrictOpeningHand: false }, [
			["a", "b"],
			["a", "c"],
		]),
		[11],
	);
});
