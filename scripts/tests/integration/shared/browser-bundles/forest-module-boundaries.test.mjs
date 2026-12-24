import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { it } from "node:test";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import { bundleFixture } from "../../../../shared/testing/fixtures/forest-bundle.mjs";

const BROWSER_MODULE_CYCLE_SOURCE_PATTERN =
	/browser module cycle:.*source-topic\.mjs.*app\.mjs/;

const FAULTS_PATTERN = /, 0 faults\s*$/;

it("Two engine modules keep separate private functions with the same name", (t) => {
	const { root, build } = bundleFixture(t);
	for (const file of [
		"features/table/engine/games/game-collect.mjs",
		"features/table/engine/deck/card-deck.mjs",
	]) {
		appendFileSync(
			buildSourceFileReader(root).locate(`src/cloudforest/${file}`),
			"\nfunction duplicateTurn() {}\n",
		);
	}
	const result = build();
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, FAULTS_PATTERN);
});

it("a cyclic import is refused even for a module with only functions", (t) => {
	const { root, build } = bundleFixture(t);
	const part = "src/cloudforest/shared/source-topic.mjs";
	appendFileSync(
		buildSourceFileReader(root).locate(part),
		'\nimport {startPage} from "../app.mjs";\n',
	);
	const result = build();
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stderr, BROWSER_MODULE_CYCLE_SOURCE_PATTERN);
});
