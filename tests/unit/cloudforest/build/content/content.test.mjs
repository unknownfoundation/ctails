// A saved game carries the fingerprint of the data it was dealt from, and Forest refuses a save whose fingerprint
// differs. The rule: an update that changes nothing Forest's game reads keeps every save playable; a change to a
// record the game reads starts a new game.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFixtureProductRecord } from "../../../../../scripts/shared/testing/roots.mjs";
import {
	readForest,
	readReviewCases,
} from "../../../../../src/cloudforest/build/content/content.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { listCollectIcons } from "../../../../../src/cloudforest/engine/collect-opening-supply.mjs";

const UNCHANGED_PATTERN = /^[0-9a-f]{64}$/;

readPageInputs();

const readRecord = (name) =>
	readFixtureProductRecord("cloudforest", `${name}.json`);

const fingerprintWith = (change = {}) => {
	return readForest((name) => {
		const record = readRecord(name);
		return Object.hasOwn(change, name) ? change[name](record) : record;
	}).fingerprint;
};

describe("the fingerprint a saved Forest game carries", () => {
	it("retains the fingerprint of saved games after the record move", () => {
		assert.equal(
			readForest().fingerprint,
			"cf57795830a36f51da148d0b5c1bde99bed48305786fc08f2b3b684c8994801c",
		);
	});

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

it("leaves a card that cannot be graded out of the dealt deck during the build read", () => {
	const [card] = readRecord("deck/cards");
	for (const right of [[], [card.wrong[0]]]) {
		const changed = readForest((name) => {
			const record = readRecord(name);
			return name === "deck/cards"
				? record.map((entry) =>
						entry.id === card.id ? { ...entry, right } : entry,
					)
				: record;
		});
		assert.equal(
			changed.cards.some(({ id }) => id === card.id),
			false,
		);
		assert.ok(changed.parts.some(({ id }) => id === card.area));
	}
});

it("a dangling AWS icon uses the no-icon path while a listed icon remains eligible for Collect", () => {
	const known = readForest();
	const card = known.cards.find((entry) => entry.hasServiceIcon);
	for (const icon of [null, "Arch_Absent-Service_64.svg"]) {
		const changed = readForest((name) => {
			const record = readRecord(name);
			return name === "deck/pages"
				? record.map((row) =>
						row.id === card.id
							? { ...row, service: { ...row.service, icon } }
							: row,
					)
				: record;
		});
		assert.equal(changed.pages[card.id].service.icon, null);
		const updated = changed.cards.find(({ id }) => id === card.id);
		assert.equal(updated.hasServiceIcon, undefined);
		assert.deepEqual(listCollectIcons([updated]), []);
	}
	assert.equal(
		known.cards.find(({ id }) => id === card.id).hasServiceIcon,
		true,
	);
	assert.deepEqual(listCollectIcons([card]), [card.service]);
});

describe("an unavailable review case leaves its twin unchanged", () => {
	const catalogue = readRecord("content/review/cases");
	const [first, twin] = catalogue.cases;
	const baseline = readReviewCases();
	for (const [label, invalid] of [
		["absent state", [{ ...first, state: "?state=absent" }]],
		["blank title", [{ ...first, title: "" }]],
		["blank group", [{ ...first, group: "" }]],
		["blank verdict", [{ ...first, verdict: "" }]],
		["blank identity", [{ ...first, id: "" }]],
		["duplicate identity", [first, { ...first }]],
	]) {
		it(label, () => {
			const candidate = readReviewCases((name) =>
				name === "content/review/cases"
					? { ...catalogue, cases: [...invalid, ...catalogue.cases.slice(1)] }
					: readRecord(name),
			);
			const records = candidate.sections.flatMap(({ cases }) => cases);
			assert.equal(records.length, catalogue.cases.length - 1);
			assert.equal(
				records.some(({ id }) => id === first.id || id === ""),
				false,
			);
			assert.deepEqual(
				records.find(({ id }) => id === twin.id),
				baseline.sections
					.flatMap(({ cases }) => cases)
					.find(({ id }) => id === twin.id),
			);
		});
	}
});
