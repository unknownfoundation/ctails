import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../src/shared/build/html.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	hasClass,
	isCode,
	isExecutableScriptType,
	readInlineScriptBody,
	readNonJsonInlineScriptBody,
} from "../../../../shared/delivery/markup-evidence.mjs";

it("retains the type, text and line of an inline script and handles code and class evidence", () => {
	const linked = {
		type: "text",
		text: "{}",
		line: 12,
		parent: { name: "script", attributes: { type: "application/json" } },
	};
	const plain = { ...linked, parent: { name: "script", attributes: {} } };

	assert.deepEqual(readInlineScriptBody(linked), {
		type: "application/json",
		text: "{}",
		line: 12,
	});
	assert.equal(readNonJsonInlineScriptBody(linked), undefined);
	assert.deepEqual(readNonJsonInlineScriptBody(plain), {
		type: "",
		text: "{}",
		line: 12,
	});
	assert.equal(
		readInlineScriptBody({ type: "text", parent: { name: "p" } }),
		undefined,
	);
	assert.equal(isExecutableScriptType("TEXT/JAVASCRIPT"), true);
	assert.equal(isExecutableScriptType("application/json"), false);
	assert.equal(isCode({ parent: { name: "style" } }), true);
	assert.equal(isCode({ parent: { name: "code" } }), false);
	assert.equal(
		hasClass({ attributes: { class: "example\tcard" } }, "card"),
		true,
	);
	assert.equal(
		hasClass({ attributes: { class: "other-card" } }, "card"),
		false,
	);
});

it("answers false for an element with no class attribute", () => {
	const [plain, marked] = [
		...listMarkupNodes(parseHtml('<span></span><span class="one two"></span>')),
	].filter((node) => node.name === "span");
	assert.equal(hasClass(plain, "two"), false);
	assert.equal(hasClass(marked, "two"), true);
});
