// The button review commands must preserve failures and confine their evidence to scratch.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	realpathSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { after, it } from "node:test";
import { fixtureGit, makeTree, removeTrees } from "../checks/tree.mjs";

const site = new URL("../../../", import.meta.url);
after(removeTrees);

function reviewFixture() {
	const root = makeTree({
		".gitignore": "scratch/\n",
		...Object.fromEntries(
			[
				new URL("../../../scripts/test/button-registry.mjs", import.meta.url),
				new URL(
					"../../../scripts/test/button-padding-and-forest.mjs",
					import.meta.url,
				),
				new URL(
					"../../../scripts/test/button-registry/measure.mjs",
					import.meta.url,
				),
				new URL(
					"../../../scripts/test/button-registry/forest-observations.mjs",
					import.meta.url,
				),
				new URL("../../lib/roots.mjs", import.meta.url),
				new URL("../../lib/build-reference.mjs", import.meta.url),
				new URL("../../../scripts/build/places.mjs", import.meta.url),
			].map((file) => [
				relative(fileURLToPath(site), fileURLToPath(file)),
				readFileSync(file, "utf8"),
			]),
		),
		"tests/lib/browser.mjs": "export const sleep = () => {};",
		"scripts/test/button-registry/review-views.mjs": `
      export const DEFAULT_ORIGIN = 'http://example.invalid/';
      export const VIEWS = [['phone', 360, 740], ['desktop', 1440, 900]];
      export const reviewViews = () => VIEWS.map(([, width, height]) => ({ site: 'cloudballoon', page: 'cloudballoon/index.html', state: '?state=end', width, height }));
      export const browserCall = fn => fn.name;
      let view;
      let measured = 0;
      export const openReview = (_, current) => { view = current; };
      export const withReviewBrowser = run => run({
        press() {},
        js(expression) {
          if (expression === 'measureTextButtons') {
            if (++measured === 1 && process.env.FAIL_FIRST === '1') throw new Error('first measurement failed');
            const padding = { top: 8, right: 16, bottom: 8, left: 16 };
            const rules = Object.fromEntries(Object.keys(padding).map(side => [side, [{ selector: '.btn' }]]));
            return ['Retry missed', 'Start new'].map(words => ({ words, button: '.btn', padding, rules }));
          }
          if (expression === 'observeRules') return {
            rows: [{ pictured: true, bullet: false, height: 32, lineHeight: 16 }, { pictured: false, bullet: true }],
            faces: [{ face: true, index: true, art: true }], decks: [{ painted: true, layered: true }], plates: 0, shadows: 0
          };
          if (expression === 'window.openingDeal()') {
            const count = Number(new URLSearchParams(view.state).get('seats'));
            const hands = Array.from({ length: count }, (_, seat) => ({ seat, cards: ['card-' + seat] }));
            const flights = hands.map(({ seat, cards: [id] }) => ({
              id, seat, path: [{x:0,y:0,time:0},{x:5,y:0,time:5},{x:10,y:0,time:10}],
              origin: {x:-1,y:-1,width:2,height:2}, end:{x:10,y:0}, target:{x:9,y:-1,width:2,height:2}, timing:{duration:10}
            }));
            return { hands, flights };
          }
          return true;
        }
      });`,
	});
	const scratch = join(root, "scratch");
	fixtureGit(root, "init", "-q");
	mkdirSync(scratch);
	const command = (name, output, failFirst = false, entryRoot = root) =>
		spawnSync(
			process.execPath,
			[join(entryRoot, "scripts/test", name + ".mjs"), output],
			{
				cwd: root,
				encoding: "utf8",
				env: {
					...process.env,
					FAIL_FIRST: failFirst ? "1" : "0",
					TMPDIR: scratch,
				},
			},
		);
	return { root, scratch, command };
}

it("reports a failed first measurement even when its retry returns buttons", () => {
	const { scratch, command } = reviewFixture();
	const clean = join(scratch, "clean");
	const lawful = command("button-registry", clean);
	assert.equal(lawful.status, 0, lawful.stdout + lawful.stderr);
	const read = (output) =>
		JSON.parse(readFileSync(join(output, "button-registry.json"), "utf8"));
	assert.equal(read(clean).views.length, 2);
	assert.deepEqual(read(clean).failures, []);
	const retry = join(scratch, "retry");
	const result = command("button-registry", retry, true);
	const registry = read(retry);
	assert.equal(registry.views.length, 2);
	assert.equal(registry.rows.length, 4);
	assert.deepEqual(
		registry.failures.map((failure) => failure.reason),
		["first measurement failed"],
	);
	assert.match(result.stdout, /1 failed views/);
	assert.equal(result.status, 1, result.stdout + result.stderr);
});

it("the registry collector accepts scratch and refuses an unignored output directory before writing", () => {
	const { root, scratch, command } = reviewFixture();
	const lawful = join(scratch, "review");
	const accepted = command("button-registry", lawful);
	assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
	assert.ok(existsSync(join(lawful, "button-registry.json")));
	const outside = join(root, "source-output");
	const refused = command("button-registry", outside);
	assert.deepEqual(
		{ status: refused.status, written: existsSync(outside) },
		{ status: 2, written: false },
		refused.stdout + refused.stderr,
	);
});

it("the padding and Forest review accepts scratch and refuses an unignored output directory before writing", () => {
	const { root, scratch, command } = reviewFixture();
	const lawful = join(scratch, "review");
	const collected = command("button-registry", lawful);
	assert.equal(collected.status, 0, collected.stdout + collected.stderr);
	const accepted = command("button-padding-and-forest", lawful);
	assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
	assert.ok(existsSync(join(lawful, "opening-deal-paths.json")));
	const outside = join(root, "source-output");
	mkdirSync(outside);
	writeFileSync(
		join(outside, "button-registry.json"),
		readFileSync(join(lawful, "button-registry.json")),
	);
	const refused = command("button-padding-and-forest", outside);
	assert.deepEqual(
		{
			status: refused.status,
			written: existsSync(join(outside, "opening-deal-paths.json")),
		},
		{ status: 2, written: false },
		refused.stdout + refused.stderr,
	);
});

it("the registry collector writes to linked ignored scratch and refuses linked unignored output", () => {
	const { root, command } = reviewFixture();
	const linked = join(makeTree(), "repository");
	symlinkSync(root, linked, "dir");
	const lawful = join(linked, "scratch", "review");
	const outside = join(linked, "source-output");
	const accepted = command("button-registry", lawful, false, linked);
	const refused = command("button-registry", outside, false, linked);
	assert.deepEqual(
		[
			{
				status: accepted.status,
				written: existsSync(join(lawful, "button-registry.json")),
			},
			{ status: refused.status, written: existsSync(outside) },
		],
		[
			{ status: 0, written: true },
			{ status: 2, written: false },
		],
		accepted.stdout + accepted.stderr + refused.stdout + refused.stderr,
	);
});

it("the padding and Forest review writes to linked ignored scratch and refuses linked unignored output", () => {
	const { root, command } = reviewFixture();
	const linked = join(makeTree(), "repository");
	symlinkSync(root, linked, "dir");
	const lawful = join(linked, "scratch", "review");
	const collected = command(
		"button-registry",
		lawful,
		false,
		realpathSync(root),
	);
	assert.equal(collected.status, 0, collected.stdout + collected.stderr);
	const outside = join(linked, "source-output");
	mkdirSync(outside);
	writeFileSync(
		join(outside, "button-registry.json"),
		readFileSync(join(lawful, "button-registry.json")),
	);
	const accepted = command("button-padding-and-forest", lawful, false, linked);
	const refused = command("button-padding-and-forest", outside, false, linked);
	assert.deepEqual(
		[
			{
				status: accepted.status,
				written: existsSync(join(lawful, "opening-deal-paths.json")),
			},
			{
				status: refused.status,
				written: existsSync(join(outside, "opening-deal-paths.json")),
			},
		],
		[
			{ status: 0, written: true },
			{ status: 2, written: false },
		],
		accepted.stdout + accepted.stderr + refused.stdout + refused.stderr,
	);
});
