import assert from "node:assert/strict";
import { it } from "node:test";
import {
	areaById,
	cardById,
	groupsHoldingCards,
	homeArea,
} from "../../../../src/cloudsoup/pages/read-reference.mjs";

it("exposes the configured home area and its checked cards through the read indexes", () => {
	assert.equal(homeArea, areaById.get("storage"));
	const card = homeArea.services.find(({ id }) => id === "amazon-s3");
	assert.ok(card);
	assert.equal(cardById.get("amazon-s3"), card);
});

it("preserves the original order of populated groups", () => {
	const groups = [
		{ id: "empty", services: [] },
		{ id: "populated", services: [{}] },
		{ id: "later", services: [{}] },
	];
	const { shown, empty } = groupsHoldingCards(groups);
	assert.deepEqual(
		shown.map(({ id }) => id),
		["populated", "later"],
	);
	assert.deepEqual(
		empty.map(({ id }) => id),
		["empty"],
	);
});

it("returns no empty groups when every group has a card", () => {
	assert.deepEqual(groupsHoldingCards([{ services: [{}] }]).empty, []);
});

it("returns no populated groups when every group is empty", () => {
	assert.deepEqual(groupsHoldingCards([{ services: [] }]).shown, []);
});
