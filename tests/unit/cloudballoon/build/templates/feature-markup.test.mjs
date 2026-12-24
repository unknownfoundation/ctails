// The page composes feature windows and the reading question's links.
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import { listMarkupNodes } from "../../../../../src/shared/build/html.mjs";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import { renderQuizPage } from "../../../../../src/cloudballoon/build/templates/page.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";

const tree = parseHtml(renderQuizPage(undefined, PAGE_ASSETS));
const nodes = (root, test) => [...listMarkupNodes(root)].filter(test);
const byId = (id) => nodes(tree, (node) => node.attributes?.id === id)[0];
const byClass = (root, name) =>
	nodes(root, (node) => node.attributes?.class?.split(" ").includes(name));

it("the safe action is first in each native window with two actions", () => {
	for (const [id, order] of [
		["dialog-leave", ["stay", "leave"]],
		["dialog-set", ["back", "start"]],
	]) {
		const dialog = byId(id);
		assert.equal(dialog.name, "dialog");
		const [actions] = byClass(dialog, "dialog-sheet-actions");
		assert.deepEqual(
			nodes(actions, (node) => node.name === "button").map(
				(node) => node.attributes["data-do"],
			),
			order,
		);
	}
});

it("the assembled reading questions retain source links", () => {
	assert.ok(byClass(tree, "source-link").length);
});

it("the assembled masthead wraps the aerostat from the source logo in its animated group", () => {
	const home = byId("home-heading");
	const [aerostat] = byClass(home, "masthead-aerostat");
	assert.equal(aerostat.name, "g");
	assert.ok(
		nodes(aerostat, (node) =>
			node.attributes?.transform?.startsWith("translate(44 3)"),
		).length,
	);
});
