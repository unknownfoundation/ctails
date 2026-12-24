// The quiz’s distinct engine responsibilities have separate modules.
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const repository = new URL("../../../", import.meta.url);

it("The area loader and verdict evidence each have one module", async () => {
	const folder = new URL("src/cloudballoon/", repository);
	const modules = [
		"engine/draw-questions.mjs",
		"engine/sitting.mjs",
		"engine/answer-clock.mjs",
		"engine/evidence.mjs",
		"adapters/load-areas.mjs",
	];
	for (const name of [...modules, "adapters/answer-history.mjs"]) {
		const source = readFileSync(
			resolveSourceUrl(new URL(name, folder)),
			"utf8",
		);
		assert.doesNotMatch(source, /\b[qcl]\b|\n\n\n/, name);
	}
});
