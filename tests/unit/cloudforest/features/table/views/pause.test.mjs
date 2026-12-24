// The paused reader receives the current game's Rules address in the cover.

import { read as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPause } from "../../../../../../src/cloudforest/features/table/views/pause.mjs";

const CLASS_PAUSE_ACTIONS_TOOL_PATTERN =
	/class="pause-actions".*tool.end.*tool.rules.*act.resume/s;

const TABLE_DATA_PAUSE_WINDOW_PATTERN =
	/\.table\[data-pause-window\] > \.tools\s*\{\s*visibility:\s*hidden/;

it("writes the supplied Rules URL to the real cover link", () => {
	const html = renderPause({
		renderWord: String,
		renderWordSpan: String,
		renderDrawing: () => "",
		use: () => "",
		rulesAddress: "rules-ladder.html",
	});
	assert.ok(html.includes('data-paused-tool="rules" href="rules-ladder.html"'));
});

{
	const read = readOwnedSource;

	it("keeps End game, Rules and Play on, in that order, in the one window below the family bar", () => {
		const template = read("features/table/views/pause.mjs");
		assert.match(template, CLASS_PAUSE_ACTIONS_TOOL_PATTERN);
		assert.match(
			read("features/table/views/pause.css"),
			TABLE_DATA_PAUSE_WINDOW_PATTERN,
		);
	});
}
