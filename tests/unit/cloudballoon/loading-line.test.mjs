// Setup keeps its actions outside the scroller that holds loading progress.
import assert from "node:assert/strict";
import { it } from "node:test";
import { parse, listMarkupNodes } from "../../../src/shared/build/html.mjs";
import { dialogs } from "../../../src/cloudballoon/features/quiz/views/dialogs.mjs";

it("the loading status scrolls with the fields while Back and Start stand in the window's action row", () => {
	const setup = [...listMarkupNodes(parse(dialogs()))].find(
		(node) => node.attributes?.id === "d-set",
	);
	const [heading, fields, foot] = setup.children.filter((node) => node.name);
	assert.equal(heading.name, "h2");
	const loading = [...listMarkupNodes(fields)].find(
		(node) => node.attributes?.class === "set-load",
	);
	assert.equal(
		loading.children.find((node) => node.attributes?.role === "status").children
			.length,
		0,
	);
	assert.equal(foot.attributes.class, "dialog-sheet-foot");
	const [actions] = foot.children.filter((node) => node.name);
	assert.equal(actions.attributes.class, "dialog-sheet-actions");
	assert.deepEqual(
		actions.children
			.filter((node) => node.name)
			.map((node) => node.attributes["data-do"]),
		["back", "start"],
	);
});
