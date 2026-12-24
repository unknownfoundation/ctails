// A group of an area that holds no card is left out of the area tiles. The
// reader sets it aside and names it, so the data side hears of it.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	areas as AREAS,
	groupsHoldingCards,
} from "../../../src/cloudsoup/pages/read-reference.mjs";
import { renderOverview as overview } from "../../../src/cloudsoup/features/reference/views/overview.mjs";
import { parse, listMarkupNodes } from "../../../src/shared/build/html.mjs";

const group = (id, services = []) => ({
	id,
	name: { text: id, ref: `made#${id}.name` },
	question: null,
	services,
});
const AT = "cloudsoup/made/index.html";

describe("groupsHoldingCards", () => {
	it("keeps the groups that hold a card in their order and sets aside those that hold none", () => {
		const { shown, empty } = groupsHoldingCards([
			group("first", [{ id: "one" }]),
			group("hollow"),
			group("last", [{ id: "two" }, { id: "three" }]),
		]);
		assert.deepEqual(
			shown.map(({ id }) => id),
			["first", "last"],
		);
		assert.deepEqual(
			empty.map(({ id }) => id),
			["hollow"],
		);
	});

	it("sets aside nothing where every group holds a card, and shows nothing where none does", () => {
		assert.deepEqual(
			groupsHoldingCards([group("only", [{ id: "one" }])]).empty,
			[],
		);
		assert.deepEqual(groupsHoldingCards([group("hollow")]).shown, []);
	});

	it("leaves no group without a card on any area of the data, so no overview draws one", () => {
		assert.ok(AREAS.length > 1);
		for (const area of AREAS)
			for (const each of area.groups)
				assert.ok(each.services.length > 0, `${area.id}/${each.id}`);
	});

	it("M3 draws no section for a group that was set aside", () => {
		const { shown } = groupsHoldingCards([
			group("first", [
				{
					id: "one",
					shortName: { text: "One", ref: "made#one" },
					formerNames: [],
					notes: [],
					icon: null,
					name: { text: "One", ref: "made#one.name" },
				},
			]),
			group("hollow"),
		]);
		const sections = [
			...listMarkupNodes(
				parse(
					overview(
						{
							systems: [],
							id: "storage",
							name: { text: "Storage", ref: "made#area" },
							groups: shown,
						},
						AT,
					),
				),
			),
		].filter((node) => node.attributes?.["data-group"]);
		assert.deepEqual(
			sections.map((node) => node.attributes["data-group"]),
			["first"],
		);
	});
});
