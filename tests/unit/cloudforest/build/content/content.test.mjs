// A saved game carries the fingerprint of the data it was dealt from, and Forest refuses a save whose fingerprint
// differs. The rule: an update that changes nothing Forest's game reads keeps every save playable; a change to a
// record the game reads starts a new game.
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { siteSourceFolder } from "../../../../../src/cloudforest/build/paths.mjs";
import { readForest } from "../../../../../src/cloudforest/build/content/content.mjs";
import { resolveSourcePath } from "../../../../../scripts/shared/testing/roots.mjs";

const UNCHANGED_PATTERN = /^[0-9a-f]{64}$/;

startPageInputs();

const readRecord = (name) =>
	JSON.parse(
		readFileSync(
			resolveSourcePath(
				join(siteSourceFolder, "../../data/cloudforest", `${name}.json`),
			),
			"utf8",
		),
	);

function fingerprintWith(change = {}) {
	return readForest((name) => {
		const record = readRecord(name);
		return Object.hasOwn(change, name) ? change[name](record) : record;
	}).fingerprint;
}

describe("the fingerprint a saved Forest game carries", () => {
	const unchanged = fingerprintWith();

	it("stays the same when only the export of the other sites changed", () => {
		assert.equal(
			fingerprintWith({
				source: (record) => ({ ...record, fingerprint: "f".repeat(64) }),
			}),
			unchanged,
		);
	});

	it("changes when a card the game deals is worded differently", () => {
		const changed = fingerprintWith({
			"deck/pages": (pages) =>
				pages.map((page, index) =>
					index === 0
						? {
								...page,
								prompt: { ...page.prompt, ask: `${page.prompt.ask} Again.` },
							}
						: page,
				),
		});
		assert.notEqual(changed, unchanged);
	});

	it("changes when the game rules in the data change", () => {
		assert.notEqual(
			fingerprintWith({
				"rules/book": (book) => ({
					...book,
					rank_bands: [...book.rank_bands].reverse(),
				}),
			}),
			unchanged,
		);
	});

	it("is taken over what the game reads: a page that fails leaves the deck as a page that is absent does", () => {
		const failing = fingerprintWith({
			"deck/pages": ([{ answer, ...page }, ...pages]) => [page, ...pages],
		});
		const absent = fingerprintWith({
			"deck/pages": ([, ...pages]) => pages,
		});
		assert.notEqual(failing, unchanged);
		assert.equal(failing, absent);
	});

	it("is the same on every build of the same data", () => {
		assert.equal(fingerprintWith(), unchanged);
		assert.match(unchanged, UNCHANGED_PATTERN);
	});
});
