// Claims for supplements and task registers in a site tree:
//   1. A site whose pages/config.mjs lists its supplements, each a file of the form task, holds and values with a task of the
//      register, ends green on `N sites read, N supplements read, 0 findings`.
//   2. A site with no `supplements` key and no folder reads 0 supplements and is green; a tree with no site ends red.
//   3. A listed name with no file, a file no list names, a key that is not task, holds or values, and a task the register
//      lacks are findings.
//   4. A fact about AWS (`"aws": true`) with no `checkedBy`, or a `checkedOn` that is no calendar day, is a finding.
//   5. A fact about AWS that still waits for a check is a finding. An empty reviewer or a conflicting check is also a finding.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { symlinkSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const GOOD = { task: "T-all-01", holds: "a table", values: { a: 1 } };
const REGISTER = "data/cloudsoup/task-ids.json";
const tree = (changes = {}) =>
	makeTree({
		"src/cloudsoup/pages/config.mjs": { supplements: ["table"] },
		"src/cloudsoup/supplements/table.json": GOOD,
		"data/cloudsoup/task-ids.json": [{ id: "T-all-01" }],
		...changes,
	});
const run = (root) => runCheck("supplements", root);

describe("supplements check", () => {
	after(removeTrees);

	it("N164 names each supplement and its own register when products exchange task IDs", () => {
		const soup = "src/cloudsoup";
		const sunset = "src/cloudsunset";
		const soupTask = "T-soup-07";
		const sunsetTask = "T-sunset-04";
		const run = (soupId, sunsetId, fact) =>
			runCheck(
				"supplements",
				makeTree({
					[`${soup}/pages/config.mjs`]: { supplements: ["fact"] },
					[`${sunset}/pages/config.mjs`]: { supplements: ["table"] },
					[`data/cloudsoup/task-ids.json`]: [{ id: soupTask }],
					[`data/cloudsunset/task-ids.json`]: [{ id: sunsetTask }],
					[`${soup}/supplements/fact.json`]: {
						task: soupId,
						holds: "A service detail",
						values: { fact },
					},
					[`${sunset}/supplements/table.json`]: { ...GOOD, task: sunsetId },
				}),
			);
		const checked = {
			aws: true,
			checkedBy: "the owner",
			checkedOn: "2026-01-02",
		};
		const planted = run(sunsetTask, soupTask, checked);
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`supplements: ${soup}/supplements/fact.json: names the task "${sunsetTask}", which data/cloudsoup/task-ids.json does not hold`,
			`supplements: ${sunset}/supplements/table.json: names the task "${soupTask}", which data/cloudsunset/task-ids.json does not hold`,
			"supplements: 2 sites read, 2 supplements read, 0 waiting facts about AWS read, 2 task registers read, 2 findings",
		]);
		const lawful = run(soupTask, sunsetTask, checked);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"supplements: 2 sites read, 2 supplements read, 0 waiting facts about AWS read, 2 task registers read, 0 findings",
		);
	});

	for (const [name, input, diagnostic] of [
		["invalid JSON", "{", /the register is not JSON/],
		["an empty list", [], /the register holds no task/],
		["an object in place of the list", {}, /the register holds no task/],
		["a blank task ID", [{ id: "" }], /tasks\[0\] must hold a nonempty id/],
	]) {
		it(`reports each unavailable register once when it holds ${name}`, () => {
			const result = run(
				tree({
					[REGISTER]: input,
					"src/cloudsoup/pages/config.mjs": { supplements: ["table", "other"] },
					"src/cloudsoup/supplements/other.json": GOOD,
				}),
			);
			assert.equal(result.code, 1, result.stderr);
			assert.equal(result.lines.length, 2, result.lines.join("\n"));
			assert.ok(result.lines[0].startsWith("supplements: " + REGISTER + ": "));
			assert.match(result.lines[0], diagnostic);
			assert.equal(
				result.last,
				"supplements: 1 sites read, 2 supplements read, 0 waiting facts about AWS read, 1 task registers read, 1 finding",
			);
		});
	}

	for (const [name, malformed] of [
		["a null row", null],
		["a missing ID", {}],
		["a blank ID", { id: " " }],
		["a numeric ID", { id: 1 }],
	]) {
		it(`names ${name} alongside a valid register entry`, () => {
			const result = run(tree({ [REGISTER]: [{ id: GOOD.task }, malformed] }));
			assert.equal(result.code, 1, result.stderr);
			assert.deepEqual(result.lines, [
				`supplements: ${REGISTER}: tasks[1] must hold a nonempty id`,
				"supplements: 1 sites read, 1 supplements read, 0 waiting facts about AWS read, 1 task registers read, 1 finding",
			]);
			const lawful = run(tree());
			assert.equal(lawful.code, 0, lawful.stderr);
			assert.equal(
				lawful.last,
				"supplements: 1 sites read, 1 supplements read, 0 waiting facts about AWS read, 1 task registers read, 0 findings",
			);
		});
	}

	it("names a register read error separately from invalid JSON", () => {
		const root = tree();
		const register = join(root, REGISTER);
		unlinkSync(register);
		symlinkSync(join(root, "data/cloudsoup"), register);
		const result = run(root);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`supplements: ${REGISTER}: cannot read the register (EISDIR)`,
			"supplements: 1 sites read, 1 supplements read, 0 waiting facts about AWS read, 0 task registers read, 1 finding",
		]);
	});

	it("N164 reports a foreign task in a selected product without reading the other registers", () => {
		const root = tree({
			"data/cloudsunset/task-ids.json": [{ id: "T-sunset-04" }],
			"src/cloudsoup/supplements/table.json": { ...GOOD, task: "T-sunset-04" },
			"src/shared/supplements/example.json": { ...GOOD, task: "T-sunset-04" },
		});
		const result = runCheck("supplements", root, ["cloudsoup"]);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`supplements: src/cloudsoup/supplements/table.json: names the task "T-sunset-04", which ${REGISTER} does not hold`,
			"supplements: 1 sites read, 1 supplements read, 0 waiting facts about AWS read, 1 task registers read, 1 finding in cloudsoup",
		]);
	});

	for (const [name, supplements] of [
		["a string", "table"],
		["a list with a null entry", [null]],
	]) {
		it(`rejects ${name} as the supplement manifest list`, () => {
			const result = run(
				tree({ "src/cloudsoup/pages/config.mjs": { supplements } }),
			);
			assert.equal(result.code, 1, result.stderr);
			assert.deepEqual(result.lines, [
				'supplements: src/cloudsoup/pages/config.mjs: "supplements" is not a list of names',
				"supplements: 1 sites read, 0 supplements read, 0 waiting facts about AWS read, 0 task registers read, 1 finding",
			]);
		});
	}

	for (const [name, file, problem, registers] of [
		[
			"a null supplement",
			null,
			"is not an object of task, holds and values",
			0,
		],
		[
			"an array in place of a supplement",
			[GOOD],
			"is not an object of task, holds and values",
			0,
		],
		[
			"null supplement values",
			{ ...GOOD, values: null },
			'"values" holds nothing',
			1,
		],
		[
			"a string in place of supplement values",
			{ ...GOOD, values: "unexpected" },
			'"values" holds nothing',
			1,
		],
	]) {
		it(`rejects ${name}`, () => {
			const result = run(
				tree({ "src/cloudsoup/supplements/table.json": JSON.stringify(file) }),
			);
			assert.equal(result.code, 1, result.stderr);
			assert.deepEqual(result.lines, [
				`supplements: src/cloudsoup/supplements/table.json: ${problem}`,
				`supplements: 1 sites read, 1 supplements read, 0 waiting facts about AWS read, ${registers} task registers read, 1 finding`,
			]);
		});
	}

	it("lets a family supplement reference a task in any public register", () => {
		const result = run(
			tree({
				"data/cloudsunset/task-ids.json": [{ id: "T-sunset-04" }],
				"src/shared/supplements/example.json": { ...GOOD, task: "T-sunset-04" },
			}),
		);
		assert.equal(result.code, 0, result.stderr);
		assert.equal(
			result.last,
			"supplements: 1 sites read, 2 supplements read, 0 waiting facts about AWS read, 2 task registers read, 0 findings",
		);
	});

	it("reads the selected site tree register and refuses an external override", () => {
		const root = tree({
			"data/cloudsoup/task-ids.json": [{ id: "T-soup-99" }],
			"src/cloudsoup/supplements/table.json": { ...GOOD, task: "T-soup-99" },
		});
		const fromRepository = runCheck("supplements", root);
		assert.equal(fromRepository.code, 0);
		assert.equal(
			fromRepository.last,
			"supplements: 1 sites read, 1 supplements read, 0 waiting facts about AWS read, 1 task registers read, 0 findings",
		);
		const invalid = tree({
			"data/cloudsoup/task-ids.json": [{ id: "T-soup-99" }],
		});
		const external = makeTree({ "tasks.json": [{ id: GOOD.task }] });
		const override = runCheck("supplements", invalid, [
			`--tasks=${join(external, "tasks.json")}`,
		]);
		assert.equal(override.code, 2);
		assert.match(override.stderr, /registers inside the site/);
		const local = runCheck("supplements", invalid);
		assert.equal(local.code, 1);
		assert.ok(
			local.lines.includes(
				'supplements: src/cloudsoup/supplements/table.json: names the task "T-all-01", which data/cloudsoup/task-ids.json does not hold',
			),
		);
	});

	it("ends green on a listed supplement of the right form, naming the sites and supplements read", () => {
		const result = run(tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"supplements: 1 sites read, 1 supplements read, 0 waiting facts about AWS read, 1 task registers read, 0 findings",
		);
	});

	it("refuses a register linked to a file outside the selected tree", () => {
		const root = tree();
		const external = makeTree({ "tasks.json": [{ id: GOOD.task }] });
		const registry = join(root, "data/cloudsoup/task-ids.json");
		unlinkSync(registry);
		symlinkSync(join(external, "tasks.json"), registry);
		const result = run(root);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"supplements: data/cloudsoup/task-ids.json: the register is outside the site",
			),
		);
	});

	it("is green for a site that lists no supplement, reading 0 of them", () => {
		const result = run(
			makeTree({
				"src/cloudsoup/pages/config.mjs": {},
				"tasks.json": [{ id: "T-all-01" }],
			}),
		);
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"supplements: 1 sites read, 0 supplements read, 0 waiting facts about AWS read, 0 task registers read, 0 findings",
		);
	});

	it("ends red, naming the reason, on a tree with no site", () => {
		const result = run(makeTree({ "tasks.json": [{ id: "T-all-01" }] }));
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"supplements: read no sites: no app holds a pages/config.mjs",
			),
		);
	});

	it("finds a listed name with no file, and a file no list names", () => {
		const missing = run(
			tree({
				"src/cloudsoup/pages/config.mjs": { supplements: ["table", "ghost"] },
			}),
		);
		assert.ok(
			missing.lines.includes(
				"supplements: src/cloudsoup/supplements/ghost.json: pages/config.mjs lists it and the file does not exist",
			),
		);
		const unlisted = run(
			tree({ "src/cloudsoup/supplements/other.json": GOOD }),
		);
		assert.ok(
			unlisted.lines.includes(
				"supplements: src/cloudsoup/supplements/other.json: src/cloudsoup/pages/config.mjs does not list it",
			),
		);
	});

	it("finds a key that is not task, holds or values, and a task the register lacks", () => {
		const result = run(
			tree({
				"src/cloudsoup/supplements/table.json": {
					...GOOD,
					task: "T-none",
					extra: 1,
				},
			}),
		);
		assert.ok(
			result.lines.includes(
				'supplements: src/cloudsoup/supplements/table.json: holds "extra", which a supplement does not',
			),
		);
		assert.ok(
			result.lines.includes(
				'supplements: src/cloudsoup/supplements/table.json: names the task "T-none", which data/cloudsoup/task-ids.json does not hold',
			),
		);
	});

	it("finds a fact about AWS with no checkedBy and a checkedOn that is no day", () => {
		const result = run(
			tree({
				"src/cloudsoup/supplements/table.json": {
					...GOOD,
					values: {
						fact: { aws: true, checkedBy: "", checkedOn: "2026-02-30" },
					},
				},
			}),
		);
		assert.ok(
			result.lines.includes(
				"supplements: src/cloudsoup/supplements/table.json: values.fact states a fact about AWS and has no checkedBy",
			),
		);
		assert.ok(
			result.lines.includes(
				'supplements: src/cloudsoup/supplements/table.json: values.fact states a fact about AWS and its checkedOn is "2026-02-30", not a day (YYYY-MM-DD)',
			),
		);
	});

	it("rejects the retired waiting exception for an unsupported Soup former name", () => {
		const result = run(
			makeTree({
				"src/cloudsoup/pages/config.mjs": { supplements: ["former-names"] },
				"src/cloudsoup/supplements/former-names.json": {
					task: "T-soup-07",
					holds: "A former name",
					values: [
						{
							service: "aws-elastic-disaster-recovery",
							name: "Example",
							aws: true,
							waits: "reviewer",
						},
					],
				},
				"data/cloudsoup/task-ids.json": [{ id: "T-soup-07" }],
			}),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"supplements: src/cloudsoup/supplements/former-names.json: values[0] is not listed as a waiting entry",
			),
		);
	});

	it("counts a fact about AWS that waits for a check, and finds one that waits for nobody or is checked and waits at once", () => {
		const waiting = run(
			tree({
				"src/cloudsoup/supplements/table.json": {
					...GOOD,
					values: [
						{ aws: true, waits: "the owner" },
						{ aws: true, waits: "the owner" },
					],
				},
			}),
		);
		assert.equal(waiting.code, 1);
		assert.ok(waiting.lines.some((line) => line.includes("not listed")));
		const bad = run(
			tree({
				"src/cloudsoup/supplements/table.json": {
					...GOOD,
					values: [
						{ aws: true, waits: " " },
						{
							aws: true,
							waits: "the owner",
							checkedBy: "x",
							checkedOn: "2026-01-01",
						},
					],
				},
			}),
		);
		assert.ok(
			bad.lines.includes(
				"supplements: src/cloudsoup/supplements/table.json: values[0].waits is empty: it names who checks the fact",
			),
		);
		assert.ok(
			bad.lines.includes(
				"supplements: src/cloudsoup/supplements/table.json: values[1] waits for a check and holds checkedBy or checkedOn: a fact is checked or waits, not both",
			),
		);
		const partial = run(
			tree({
				"src/cloudsoup/supplements/table.json": {
					...GOOD,
					values: { aws: true, waits: "the owner", checkedBy: "the reader" },
				},
			}),
		);
		assert.equal(partial.code, 1, partial.stderr);
		assert.equal(
			partial.lines[0],
			"supplements: src/cloudsoup/supplements/table.json: values waits for a check and holds checkedBy or checkedOn: a fact is checked or waits, not both",
		);
	});
});
