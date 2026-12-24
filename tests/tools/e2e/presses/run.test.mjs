// The presses command selects exact addresses and checks the controls found on freshly opened pages.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../scripts/shared/testing/fixtures/check-tree.mjs";

const RUNNER = fileURLToPath(
	new URL("../../../e2e/presses/run.mjs", import.meta.url),
);
const BROWSER = new URL("../../../e2e/lib/browser.mjs", import.meta.url).href;
const PAGE = "cloudforest/index.html";
const END = "?screen=end";
const CARDS = "?step=4&areas=storage,databases";
const ANCHOR = "#scores";
const STATES = ["", END, CARDS, ANCHOR];
const SAME = "0 differ, 0 unsteady, 0 broken";
const REFERENCE = { ["reference/dist/" + PAGE]: "<p>Reference table</p>" };
const AGAINST_REFERENCE = "--against=<fixture>/reference";

async function plantedBrowser() {
	const { runInNewContext } = await import("node:vm");
	const loads = new Map(Object.entries(JSON.parse(process.env.PRESS_LOADS)));
	let location, controls, errors;
	const js = (expression) =>
		runInNewContext(expression, {
			location,
			document: {
				querySelectorAll: () => controls,
				readyState: "complete",
				fonts: { ready: Promise.resolve() },
			},
			getComputedStyle: () => ({ visibility: "visible" }),
		});
	return {
		js,
		async load(url) {
			location = new URL(url);
			const address = location.search + location.hash;
			console.log("loaded " + address);
			const queue = loads.get(address) ?? [[]];
			const next = queue.length > 1 ? queue.shift() : queue[0];
			if (next === null) return false;
			errors = next.errors ?? [];
			controls = (next.controls ?? next).map((text) => ({
				localName: "button",
				textContent: text,
				getClientRects: () => [1],
				closest: () => null,
				getAttribute: () => null,
			}));
			return true;
		},
		async press(expression) {
			const target = await js(expression);
			if (!target) return false;
			console.log("pressed " + target.textContent);
			if (target.textContent === "Choose another game")
				location = new URL("index.html", location);
			return true;
		},
		errors: () => errors,
		frame: () => Buffer.from("frame"),
		close: () => {},
	};
}

function runPresses(args, loads = {}, files = {}) {
	// Substitute only the browser module. The command still uses its own registry, selectors and press expressions.
	const browser =
		"data:text/javascript," +
		encodeURIComponent(
			"export const sleep = async () => {}; export const viewsOf = () => [[360, 360, 740]]; " +
				plantedBrowser +
				"; export { plantedBrowser as browser };",
		);
	const loader =
		"data:text/javascript," +
		encodeURIComponent(
			`export const resolve = async (name, context, next) => {
      const found = await next(name, context);
      return found.url === ${JSON.stringify(BROWSER)} ? { url: ${JSON.stringify(browser)}, shortCircuit: true } : found;
    };`,
		);
	const register =
		"data:text/javascript," +
		encodeURIComponent(
			`import { register } from 'node:module'; register(${JSON.stringify(loader)});`,
		);
	const root = buildCheckFixtureTree({
		["dist/" + PAGE]: "<p>Table</p>",
		"src/cloudforest/page-registry.json": JSON.stringify({
			pages: { [PAGE]: {} },
			states: STATES.map((state) => ({ page: PAGE, state })),
		}),
		...files,
	});
	const result = spawnSync(
		process.execPath,
		[
			"--import",
			register,
			RUNNER,
			"cloudforest",
			`--root=${root}`,
			"--views=360",
			"--no-scenes",
			...args.map((arg) => arg.replace("<fixture>", root)),
			`--against=${root}`,
		],
		{
			env: { ...process.env, PRESS_LOADS: JSON.stringify(loads) },
			encoding: "utf8",
		},
	);
	assert.ifError(result.error);
	assert.equal(result.signal, null);
	assert.ok(result.stdout, result.stderr);
	return {
		...result,
		opened: [...result.stdout.matchAll(/^loaded (.*)$/gm)].map(
			(match) => match[1],
		),
	};
}

describe("the presses command", () => {
	after(stopFixtureTrees);

	it("sweeps only the named state without requiring an all-states sweep", () => {
		const { status, stdout, opened } = runPresses([
			`--only-states=${PAGE}${END}`,
		]);
		assert.equal(status, 0, stdout);
		assert.deepEqual(opened, [END, END]);
		assert.match(stdout, new RegExp(`1 compared, ${SAME}`));
	});

	it("reads exact addresses from a list before sharding, including commas inside a query", () => {
		const files = {
			"states.txt": ` ${PAGE}${CARDS}\r\n${PAGE}${ANCHOR}\r\n${PAGE}${CARDS}\n`,
		};
		const first = runPresses(
			["--only-states=<fixture>/states.txt", "--shard=1/2"],
			{},
			files,
		);
		const second = runPresses(
			["--only-states=<fixture>/states.txt", "--shard=2/2"],
			{},
			files,
		);
		for (const run of [first, second]) assert.equal(run.status, 0, run.stdout);
		assert.deepEqual(first.opened, [ANCHOR, ANCHOR]);
		assert.deepEqual(second.opened, [CARDS, CARDS]);
	});

	it("fails a mistyped state and names the address before opening a page", () => {
		const missing = PAGE + "?typo=review";
		const result = runPresses([`--only-states=${missing}`]);
		assert.notEqual(result.status, 0, result.stdout);
		assert.ok(result.stderr.includes(missing), result.stderr);
		assert.deepEqual(result.opened, []);
	});

	it("names every missing address even when other entries in the list match", () => {
		const missing = [PAGE + "?typo=one", PAGE + "#typo-two"];
		const files = { "states.txt": [PAGE + END, ...missing].join("\n") };
		const result = runPresses(
			["--only-states=<fixture>/states.txt"],
			{},
			files,
		);
		assert.notEqual(result.status, 0, result.stdout);
		for (const address of missing)
			assert.ok(result.stderr.includes(address), result.stderr);
		assert.deepEqual(result.opened, []);
	});

	it("allows a shard with no assigned states when the address is registered", () => {
		const result = runPresses([`--only-states=${PAGE}${END}`, "--shard=2/2"]);
		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, new RegExp(`0 compared, ${SAME}`));
		assert.deepEqual(result.opened, []);
	});

	it("keeps a plain page selection on the ordinary sweep and enables every state with all-states", () => {
		const args = [`--only=${PAGE}`];
		assert.deepEqual(runPresses(args).opened, ["", ""]);
		assert.deepEqual(
			runPresses([...args, "--all-states"]).opened,
			STATES.flatMap((state) => [state, state]),
		);
	});

	it("reports a control missing on a fresh load as unsteady", () => {
		const { status, stdout } = runPresses(["--all-states"], {
			[END]: [["Again"], ["Again"], []],
		});
		assert.equal(status, 1, stdout);
		assert.match(stdout, /UNSTEADY .*screen=end.*press 1.*A.*control/);
		assert.match(stdout, /0 differ, 1 unsteady, 0 broken/);
		assert.doesNotMatch(stdout, /^pressed /m);
	});

	it("reports reordered controls without pressing the replacement at the old index", () => {
		const controls = ["Again", "Choose another game"];
		const { status, stdout } = runPresses(["--all-states"], {
			[END]: [controls, controls, [...controls].reverse()],
		});
		assert.equal(status, 1, stdout);
		assert.match(stdout, /UNSTEADY .*screen=end.*press 1.*A.*control/);
		assert.match(stdout, /0 differ, 1 unsteady, 0 broken/);
		assert.doesNotMatch(stdout, /^pressed /m);
	});

	it("checks whether different initial control lists also vary within a root", () => {
		const { status, stdout } = runPresses(
			["--all-states", AGAINST_REFERENCE],
			{
				[END]: [[], ["Again"], ["Again"]],
			},
			REFERENCE,
		);
		assert.equal(status, 1, stdout);
		assert.match(stdout, /UNSTEADY .*screen=end.*A.*control/);
		assert.match(stdout, /0 differ, 1 unsteady, 0 broken/);
	});

	it("reports a stable difference between the two roots as a difference", () => {
		const { status, stdout } = runPresses(
			["--all-states", AGAINST_REFERENCE],
			{
				[END]: [[], ["Again"], [], ["Again"]],
			},
			REFERENCE,
		);
		assert.equal(status, 1, stdout);
		assert.match(stdout, /DIFFERS .*screen=end.*0 controls in A, 1 in B/);
		assert.match(stdout, /1 differ, 0 unsteady, 0 broken/);
	});

	it("reports initial lists from the same address as unsteady when they disagree", () => {
		const { status, stdout, opened } = runPresses(
			[`--only-states=${PAGE}${END}`],
			{
				[END]: [[], ["Again"], [], ["Again"]],
			},
		);
		assert.equal(status, 1, stdout);
		assert.match(stdout, /UNSTEADY .*screen=end.*control/);
		assert.match(stdout, /0 differ, 1 unsteady, 0 broken/);
		assert.deepEqual(opened, [END, END]);
	});

	it("opens the original address for the next press after a control navigates", () => {
		const controls = ["Choose another game", "Again"];
		const { status, stdout } = runPresses(["--all-states"], {
			[END]: [controls],
		});
		assert.equal(status, 0, stdout);
		assert.deepEqual(stdout.match(/^pressed .*$/gm), [
			"pressed Choose another game",
			"pressed Choose another game",
			"pressed Again",
			"pressed Again",
		]);
		assert.match(stdout, new RegExp(SAME));
	});

	it("keeps load failures and script errors broken", () => {
		for (const result of [
			null,
			{ controls: [], errors: ["planted script error"] },
		]) {
			const { status, stdout } = runPresses(["--all-states"], {
				[END]: [["Again"], ["Again"], result],
			});
			assert.equal(status, 1, stdout);
			assert.match(stdout, /BROKEN .*screen=end.*press 1/);
			assert.match(stdout, /0 differ, 0 unsteady, 1 broken/);
		}
	});
});
