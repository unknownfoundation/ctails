import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReferenceServiceGroups } from "../../../../../src/cloudsoup/build/content/reference-area-groups.mjs";
import {
	areas,
	homeArea,
	readReference,
} from "../../../../../src/cloudsoup/build/content/read-reference.mjs";
import { readPageLocales } from "../../../../../src/cloudsoup/build/content/locales.mjs";
import { readPageSettings } from "../../../../../src/cloudsoup/build/content/page-settings.mjs";

readPageLocales();
readPageSettings();
readReference();

it("exposes the configured home area and its checked cards through the reference reader", () => {
	assert.equal(
		homeArea,
		areas.find(({ id }) => id === "storage"),
	);
	const card = homeArea.services.find(({ id }) => id === "amazon-s3");
	assert.ok(card);
	assert.equal(
		areas
			.flatMap(({ services }) => services)
			.find(({ id }) => id === "amazon-s3"),
		card,
	);
});

it("preserves the original order of populated groups", () => {
	const groups = [{ id: "empty" }, { id: "populated" }, { id: "later" }];
	const { shown, empty } = buildReferenceServiceGroups(groups, [
		{ group: "populated" },
		{ group: "later" },
	]);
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
	assert.deepEqual(
		buildReferenceServiceGroups([{ id: "populated" }], [{ group: "populated" }])
			.empty,
		[],
	);
});

it("returns no populated groups when every group is empty", () => {
	assert.deepEqual(
		buildReferenceServiceGroups([{ id: "empty" }], []).shown,
		[],
	);
});
