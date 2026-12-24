// The deferred table mounts only one question and keeps the supplied timer on it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { startGameTables } from "../../../../../../src/cloudforest/adapters/game-tables.mjs";
import { buildPartLoader } from "../../../../../../src/cloudforest/adapters/parts.mjs";
import {
	applyTableResources,
	bindParts,
} from "../../../../../../src/cloudforest/features/table/managers/table-parts.mjs";
import { applyScriptWords } from "../../../../../../src/cloudforest/shared/script-word-book.mjs";

it("draws one question across repeated table-part loads", async (test) => {
	const events = [];
	let current;
	const question = { markup: "question" };
	const placements = [];
	const surface = {
		set innerHTML(markup) {
			events.push(markup);
		},
		insertAdjacentHTML(position, markup) {
			assert.equal(position, "beforeend");
			assert.equal(markup, question.markup);
		},
		setAttribute: () => undefined,
		querySelector: (selector) =>
			selector === ".tools"
				? { before: (node) => placements.push(node) }
				: null,
		querySelectorAll: () => [],
	};
	const main = {
		insertAdjacentHTML(position, markup) {
			assert.equal(position, "beforebegin");
			events.push(markup);
		},
	};
	const parts = {
		table: { art: "grove", words: {}, board: "board ", cover: "cover" },
		"game-last-card": { markup: "question", pieces: { timer: "clock" } },
	};
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.document = {
		documentElement: { dataset: {} },
		getElementById: (id) =>
			({
				main,
				table: surface,
				"question-window": question,
				"game-data": { textContent: '{"offers":{"last-card":{"handSize":4}}}' },
				"table-style-end": { before: (link) => link.onload() },
			})[id],
		createElement: () => ({}),
	};
	globalThis.window = {
		CTales: {
			parts: {
				start: () => ({
					retry: async (name) => ({ state: "ready", content: parts[name] }),
				}),
			},
		},
	};
	startBoardPage({ params: {} });
	startGameTables(() => "wide");
	buildPartLoader();
	applyScriptWords({});
	bindParts({
		readQuestionWindow: () => current,
		bindQuestionWindowElements: (mounted, timer) => {
			current = mounted;
			events.push([mounted.markup, timer]);
		},
		bindHandRail: () => undefined,
		bindPauseCover: () => undefined,
	});
	await applyTableResources("last-card");
	await applyTableResources("last-card");
	assert.deepEqual(events, [
		"grove",
		"board cover",
		["question", "clock"],
		"board cover",
	]);
	assert.deepEqual(placements, [question, question]);
	assert.equal(current, question);
});
