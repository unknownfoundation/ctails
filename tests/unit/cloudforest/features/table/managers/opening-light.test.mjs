// Interrupted opening motion releases its temporary light state.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { startOpeningLight } from "../../../../../../src/cloudforest/features/table/managers/opening-light.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

it("clears the opening glow when animation readiness rejects", async (test) => {
	const page = builtDocument(
		'<html><body><main id="main"><div id="table"></div></main></body></html>',
	);
	const table = page.getElementById("table");
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "getComputedStyle"));
	globalThis.document = page;
	globalThis.getComputedStyle = () => ({ getPropertyValue: () => "40ms" });
	startBoardPage({ params: {} });
	const error = new Error("animation interrupted");
	const motion = startOpeningLight(table, () => {
		assert.equal(table.classList.contains("motion-light"), true);
		assert.equal(table.classList.contains("motion-lit"), false);
		return { finished: Promise.reject(error) };
	});
	await assert.rejects(motion, error);
	assert.equal(table.classList.contains("motion-light"), false);
	assert.equal(table.classList.contains("motion-lit"), false);
});
