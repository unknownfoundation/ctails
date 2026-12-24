import { readTextContent } from "../../../../../../src/shared/build/html.mjs";
import { renderQuizDialogs } from "../../../../../../src/cloudballoon/build/templates/feature-markup.mjs";
// Setup keeps its actions outside the scroller that holds loading progress.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../../../src/shared/build/html.mjs";
import { renderDialogs } from "../../../../../../src/cloudballoon/build/templates/quiz/dialogs.mjs";

const QUESTIONS_YOU_ANSWER_RIGHT_PATTERN =
	/Questions you answer right stay in this browser/;

it("the loading status scrolls with the fields while Back and Start stand in the window's action row", () => {
	const setup = [
		...listMarkupNodes(
			parseHtml(
				renderDialogs({
					defaultRow: { id: "storage", field: "area.0", name: "Storage" },
					renderLabelledWord: (
						key,
						_fields,
						{ tag = "span", attributes = "" } = {},
					) => `<${tag}${attributes}>${key}</${tag}>`,
					renderQuizAboutBody: () => "",
				}),
			),
		),
	].find((node) => node.attributes?.id === "dialog-set");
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

const dialogs = [...listMarkupNodes(parseHtml(renderQuizDialogs()))];
const byId = (id) => dialogs.find((node) => node.attributes?.id === id);
const byClass = (root, name) =>
	[...listMarkupNodes(root)].filter((node) =>
		node.attributes?.class?.split(" ").includes(name),
	);

it("About reads inline with the family heading and its storage paragraph", () => {
	const about = byId("dialog-about");
	assert.equal(about.name, "dialog");
	assert.ok(Object.hasOwn(about.attributes, "open"));
	assert.equal(byId(about.attributes["aria-labelledby"]).name, "h2");
	assert.equal(byClass(about, "about-sheet-body").length, 1);
	assert.match(readTextContent(about), QUESTIONS_YOU_ANSWER_RIGHT_PATTERN);
});
