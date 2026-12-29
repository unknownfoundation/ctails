// Only the live table head provides the deferred board address, and only a rules head ships the family press script.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import {
	buildReviewEnvironment,
	REVIEW_RELEASE,
} from "../../../../../src/shared/build/review-addresses.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	renderRulesDocumentHead,
	renderTableDocumentHead,
} from "../../../../../src/cloudforest/build/templates/document-head.mjs";

const EMPTY_HEAD_SCRIPT = /<script>\s*<\/script>/;
const HEAD_SCRIPTS = /<script>([\s\S]*?)<\/script>/g;
it("ships the deferred board address and eager script only with the live table head", () => {
	readPageInputs();
	const table = renderTableDocumentHead();
	const rules = renderRulesDocumentHead("ladder");
	assert.ok(table.includes('data-board-views="board-views.js"'));
	assert.ok(table.includes('src="board.js" defer'));
	assert.ok(!rules.includes("data-board-views="));
});

it("waits for the game script only on a game page and gives a rules page the family press script", () => {
	readPageInputs();
	const table = renderTableDocumentHead();
	const rules = renderRulesDocumentHead("ladder");
	assert.ok(table.includes('class="script-not-ready"'));
	assert.ok(!table.includes("shared/sound/press.js"));
	assert.ok(!rules.includes("script-not-ready"));
	assert.ok(
		rules.includes('<script src="../shared/sound/press.js" defer></script>'),
	);
});

it("keeps a requested question hidden until startup releases it and leaves a sound visit visible", () => {
	readPageInputs();
	const environment = buildReviewEnvironment({}, { reviewAddresses: true });
	const head = renderTableDocumentHead(environment);
	const scripts = Array.from(
		head.matchAll(HEAD_SCRIPTS),
		([, source]) => source,
	);
	const opening = scripts.at(-1);
	for (const [search, held] of [
		["?screen=table&game=last-card&state=question", true],
		["?screen=setup&step=players&game=last-card", true],
		["?screen=end&game=last-card", true],
		["?screen=table&game=last-card&state=your-turn&notice=progress-lost", true],
		["?screen=home&dialog=about", true],
		["?sound=off", false],
		["?shuffle-time=500&animal=hedgehog&awards=given", false],
		["", false],
	]) {
		const style = { opacity: "", length: 1 };
		const window = {};
		const root = { style, dataset: {} };
		runInNewContext(opening, {
			window,
			document: { documentElement: root },
			URLSearchParams,
			location: { search },
			setTimeout: () => 1,
			clearTimeout: () => undefined,
			addEventListener: () => undefined,
		});
		assert.equal(style.opacity, held ? "0" : "", search);
		window[REVIEW_RELEASE]?.();
		assert.equal(style.opacity, "", search);
	}
	assert.doesNotMatch(renderTableDocumentHead(), EMPTY_HEAD_SCRIPT);
});
