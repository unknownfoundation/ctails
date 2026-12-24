import assert from "node:assert/strict";
import test from "node:test";
import { renderMasthead } from "../../../../../../src/cloudsunset/features/scene/views/masthead-view.mjs";

test("draws the prepared logo in the title and keeps the name's inter-word space", () => {
	const logo = '<svg aria-hidden="true"></svg>';
	const markup = renderMasthead({
		logo,
		renderWord: (key) => (key === "masthead.cloud" ? "Cloud" : "Sunset"),
	});
	assert.ok(
		markup.includes(
			`<h1 class="masthead-content">${logo}<span class="masthead-name">`,
		),
	);
	assert.ok(
		markup.includes(
			'class="masthead-cloud">Cloud </span><span data-label="bar.products.cloudsunset" class="masthead-wordmark">Sunset</span>',
		),
	);
});
