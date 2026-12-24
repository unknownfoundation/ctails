// Every condition the data holds is visible on the card that shows its value: the cards' own figures and tables, and the
// table of the group the card is a row of.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { areas as AREAS } from "../../../src/cloudsoup/build/content/read-reference.mjs";
import { buildCardPagePath as cardPage } from "../../../src/cloudsoup/build/paths.mjs";
import {
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { built, cardArticle } from "../../support/cloudsoup/page-records.mjs";
import { readPageInputs } from "../../../src/cloudsoup/build/templates/presentation.mjs";

readPageInputs();

const TH_PATTERN = /^h[1-6]$|^th$/;

function* conditionsIn(value) {
	if (value === null || typeof value !== "object") return;
	if (typeof value.condition === "string") yield value.condition;
	for (const member of Object.values(value)) yield* conditionsIn(member);
}

describe("the conditions of a card", () => {
	it("are all shown on its page, each beside a value, none inside a heading", () => {
		let examined = 0;
		for (const area of AREAS)
			for (const card of area.services) {
				const group = area.groups.find(
					(candidate) => candidate.id === card.group,
				);
				const held = new Set([
					...conditionsIn(card.numbers),
					...conditionsIn(card.panels),
					...(group?.table?.rows.some((row) => row.type === card.id)
						? conditionsIn(group.table)
						: []),
				]);
				const nodes = [
					...listMarkupNodes(
						cardArticle(built(cardPage(area.id, card.id)), card),
					),
				];
				const shown = nodes.filter((node) =>
					node.attributes?.["data-field"]?.endsWith(".condition"),
				);
				assert.deepEqual(
					[...held].filter(
						(condition) =>
							!shown.some((node) => readTextContent(node) === condition),
					),
					[],
					card.id,
				);
				for (const node of shown) {
					examined++;
					assert.ok(
						!(
							node.parent &&
							[...walkUp(node)].some((parent) => TH_PATTERN.test(parent.name))
						),
						card.id,
					);
				}
			}
		assert.ok(examined >= 20, "the data holds twenty-odd conditions on cards");
	});
});

function* walkUp(node) {
	for (let parent = node.parent; parent; parent = parent.parent) yield parent;
}
