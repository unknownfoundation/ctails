// The address owns its shard even when multiple scenes open it.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { stateSelector } from "./selection.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../scripts/shared/testing/fixtures/check-tree.mjs";

const MISSING_TXT_PATTERN = /missing.txt/;

const SHARD_PATTERN = /--shard/;

const first = { page: "a/first.html", state: "" };

const anchored = { ...first, state: "#details" };

const search = { ...first, state: "?search" };

const other = { page: "a/other.html", state: "" };

const secondSite = { page: "b/first.html", state: "" };

const cases = [other, search, first, anchored];

describe("runner state selection", () => {
	after(stopFixtureTrees);
	it("keeps every state on an exact page, including two pages with the same basename", () => {
		const select = stateSelector(["--only=b/first.html,a/first.html"]);
		assert.deepEqual(select([...cases, secondSite]), [
			search,
			first,
			anchored,
			secondSite,
		]);
		assert.deepEqual(stateSelector([])(cases), cases);
	});

	it("reads a newline list, tolerates duplicate and gone pages, and leaves an empty list empty", () => {
		const root = buildCheckFixtureTree({
			"changed.txt": " a/first.html\r\na/gone.html\r\na/first.html\n",
			"empty.txt": "",
		});
		const select = (file) =>
			stateSelector([`--only=${join(root, file)}`])(cases);
		assert.deepEqual(select("changed.txt"), [search, first, anchored]);
		assert.deepEqual(select("empty.txt"), []);
		assert.throws(() => select("missing.txt"), new RegExp(MISSING_TXT_PATTERN));
	});

	it("assigns sorted page and state addresses once across sites, independent of registry order", () => {
		const split = (siteCases) =>
			[1, 2, 3].map((index) => {
				const select = stateSelector([`--shard=${index}/3`]);
				return [...select(siteCases), ...select([secondSite])];
			});
		const expected = [[first, other], [anchored, secondSite], [search]];
		assert.deepEqual(split(cases), expected);
		assert.deepEqual(split([...cases].reverse()), expected);
	});

	it("filters before splitting and keeps every job at a shared scene or sweep address together", () => {
		const scene = { ...first, steps: [], name: "visit" };
		const sweep = { page: first.page };
		const jobs = [other, anchored, scene, sweep];
		const split = (i) =>
			stateSelector(["--only=a/first.html", `--shard=${i}/3`])(jobs);
		assert.deepEqual(split(1), [scene, sweep]);
		assert.deepEqual(split(2), [anchored]);
		assert.deepEqual(split(3), []);
	});

	it("rejects malformed or out-of-range shard and list arguments", () => {
		for (const value of [
			"",
			"0/1",
			"1/0",
			"2/1",
			"1.5/2",
			"1/2/3",
			"1/9007199254740992",
		]) {
			assert.throws(
				() => stateSelector([`--shard=${value}`]),
				new RegExp(SHARD_PATTERN),
			);
		}
		for (const arg of ["--only=", "--only", "--shard"])
			assert.throws(() => stateSelector([arg]));
	});
});
