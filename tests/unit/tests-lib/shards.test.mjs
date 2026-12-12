// The launcher exercises each real runner with a local browser double, including zero-work shards.
import { resolveSourcePath } from "../../lib/roots.mjs";
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { planAddresses } from "../../../tests/lib/shards.mjs";
import {
	makeTree,
	removeTrees,
	writeFixtureSiteRegistry,
} from "../checks/tree.mjs";

const runners = ["frames", "presses", "motion", "geometry"];
const wrapper = "tests/lib/shards.mjs";
const kept = "example/first.html",
	skipped = "example/second.html";

function addressTree(product, states, addressWork = {}) {
	const page = product + "/index.html";
	const files = Object.fromEntries(
		[
			"tests/addresses/run.mjs",
			"tests/addresses/registered.mjs",
			"tests/addresses/forest-board.mjs",
			"tests/addresses/visibility/visit.mjs",
			"tests/addresses/page-keys.mjs",
			"tests/addresses/interface-words/run.mjs",
			"src/cloudforest/config/table-layout.json",
			"src/cloudforest/locales/clock.json",
			"src/cloudforest/locales/score.json",
			"tests/lib/roots.mjs",
			"tests/lib/build-reference.mjs",
			"tests/lib/selection.mjs",
			"tests/lib/action-positions.mjs",
			"scripts/build/places.mjs",
			wrapper,
		].map((path) => [path, readFileSync(resolveSourcePath(path), "utf8")]),
	);
	Object.assign(files, {
		["src/" + product + "/pages.json"]: {
			pages: { [page]: {} },
			states: states.map((state) => ({ page, state })),
		},
		["dist/" + page]: "<h1>Example</h1>",
		"scripts/build/node-version.mjs": "",
		"scripts/check/lib.mjs":
			'export const read = () => ""; export const walk = () => [];',
		"scripts/check/window-shadow-token.mjs":
			"export const readWindowShadowTokens = () => ({ findings: [] });",
		"scripts/check/interface-words/source.mjs":
			"export const contentAttributes = () => [];",
		"scripts/check/texts/records.mjs":
			"export const recordReader = () => () => null;",
		"scripts/check/pseudo-locale/build.mjs": `
      import { join } from 'node:path';
      export const openPseudoBuild = ({ root, site }) => ({ root, dist: join(root, 'dist'), close() {} });
    `,
		"tests/lib/browser.mjs": `
      export let activeView;
      export const viewsOf = () => [['360', 360, 740], ['1440', 1440, 900]];
      export const browser = async port => ({
        async send(method, options) { if (method === 'Emulation.setDeviceMetricsOverride') activeView = options; return {}; },
        async settle() {}, async close() {},
      });
    `,
		"tests/addresses/page.mjs": `
      import { runInNewContext } from 'node:vm';
      import { activeView } from '../lib/browser.mjs';
      export const setAddressViewport = (tab, view) => tab.send('Emulation.setDeviceMetricsOverride', view);
      export function addressPage(tab) {
        let planted;
        return {
          async open(url) { this.address = url; planted = false; },
          async until(reader, reason, product, address = '', phone) {
            if (product !== 'cloudsoup' || !address.includes('#')) return;
            const location = new URL(this.address);
            const document = {
              title: 'Example',
              querySelector(selector) {
                return selector === 'main :is(h1, h2):not(#search-status, #results *)' ? { textContent: 'Example' } : null;
              },
              getElementById(id) { return ['exact target', 'unreadable'].includes(id) ? { id } : null; },
            };
            if (!runInNewContext('(' + reader + ')(product, address, phone)', { URL, document, location, product, address, phone })) {
              throw new Error(reason);
            }
          },
          async read(operation) {
            if (this.address.endsWith('?state=paused') && operation.toString().includes('dataset.cover')) return 'paused';
            if (this.address.endsWith('?state=paused') && operation.toString().includes('.sleep.is-awake')) return true;
            if (operation.name === 'forestBoardMeasures' && this.address.endsWith('?state=paused')) {
              return ['T.15','T.18','T.19','T.21'].map(id=>({id,holds:true}));
            }
            if (operation.name === 'plantWords') planted = true;
            if (operation.name !== 'observeInterfaceWords') return [];
            if (this.address.endsWith('#unreadable') && activeView.mobile) return [];
            return [{ selector: 'h1' }, ...(planted ? [{ selector: '#word-plant' }] : [])];
          },
          async key(key) { console.log('key', JSON.stringify(key), activeView.width, new URL(this.address).search); },
          clean() {},
          get observedViewport() { return activeView; },
          setViewport: view => setAddressViewport(tab, view),
        };
      }
    `,
		"tests/addresses/balloon.mjs": `
      export const balloonAddressFindings = () => [];
      export const wholeBalloonControl = () => true;
      export const balloonActionCases = ({ page, url, width }) => [['play a quiz', () => page.open(url + '?state=played')]];
      export const checkBalloonReading = (_tab, page, url) => page.open(url);
    `,
		"tests/addresses/windows.mjs":
			"export const balloonWindowCases = () => [];",
		"tests/addresses/soup.mjs":
			addressWork.soup ?? "export const soupCases = () => [];",
		"tests/addresses/forest.mjs":
			addressWork.forest ?? "export const forestCases = () => [];",
		"tests/addresses/interface-words/observe.mjs":
			"export function observeInterfaceWords() {}",
		"tests/addresses/interface-words/facts.mjs":
			"export const pageFacts = () => []; export const factsForAddress = () => [];",
		"tests/addresses/interface-words/words.mjs": `
      export const findStateWords = (words, { page, state, width }) => words.some(word => word.selector === '#word-plant')
        ? [['text', 'Literal runtime word'], ['aria-label', 'Literal runtime attribute'], ['::before content', 'Literal generated word']]
          .map(([target, text]) => page + state + ' [state ' + JSON.stringify(state) + ', width ' + width + '] #word-plant ' + target + ' "' + text + '"')
        : [];
    `,
		"tests/addresses/sunset.mjs":
			"export const checkSunsetAddress = async () => {}; export const checkSunsetWithoutScripts = async () => {};",
		"tests/addresses/visibility/measure.mjs": `
      export function measureVisibility(page, view) {
        if (view.mobile && page.address.endsWith('?case=broken')) throw new Error('measurement unavailable');
        return { elements: [] };
      }
    `,
		"tests/addresses/visibility/border-gestures.mjs":
			"export const borderGestures = () => null;",
		"tests/addresses/visibility/records.mjs":
			"export const readVisibilityRecords = () => ({ fieldNames: [], readList() {} });",
		"tests/addresses/visibility/kinds.mjs":
			'export const groupFindingKinds = () => []; export const formatFindingKind = () => "";',
		"tests/addresses/visibility/rules.mjs":
			'export const findVisibilityFindings = () => []; export const formatVisibilityFinding = () => "";',
	});
	const root = makeTree(files);
	writeFixtureSiteRegistry(root, { includeAllSites: true, refresh: true });
	return root;
}

function runAddresses(root, product, flags, env = process.env) {
	return spawnSync(
		process.execPath,
		[join(root, "tests/addresses/run.mjs"), product, ...flags],
		{ encoding: "utf8", env },
	);
}

function addressObservations(result, status, action) {
	return [...result.stdout.matchAll(/^address observation: (.+)$/gm)]
		.map(([, record]) => JSON.parse(record))
		.filter(
			(observation) =>
				observation.status === status && observation.action === action,
		)
		.map(({ address, width, height }) => [address, width, height]);
}

// Copy the entry points to a tiny site. Its browser records addresses locally and returns a steady frame.
function fixture() {
	const files = {};
	for (const path of [
		wrapper,
		"tests/lib/selection.mjs",
		"tests/lib/build-reference.mjs",
		"tests/lib/roots.mjs",
		"tests/lib/pixels.mjs",
		"tests/lib/review-index.mjs",
		"scripts/look/page.mjs",
		"scripts/test/report-run.mjs",
		"scripts/build/places.mjs",
		...runners.map((runner) => `tests/${runner}/run.mjs`),
		"tests/frames/same.mjs",
		"tests/frames/states.mjs",
		"tests/frames/sunset-settle.mjs",
		...["balloon", "judge", "measure", "sunset"].map(
			(name) => `tests/geometry/${name}.mjs`,
		),
	]) {
		files[path] = readFileSync(resolveSourcePath(path), "utf8");
	}
	files["tests/lib/browser.mjs"] = `
    export const viewsOf = (value) => value.split(',').map((width) => [width, Number(width), 740]);
    export const sleep = async () => {};
    export const browser = async (port) => ({
      load(url) { console.log('visit', port, url.slice(url.lastIndexOf('/example/') + 1)); return true; },
      js(expression) {
        if (expression.includes('measurePage')) return { elements: [], scrollWidth: 0 };
        if (expression.includes('querySelectorAll')) return [];
        return 1;
      },
      errors: () => [], frame: () => Buffer.from('steady'), act() {}, close() {},
      hold: () => 0, animations: () => [], heard: () => ['sound']
    });
  `;
	const states = [
		{ page: skipped, state: "", plays: "arrival" },
		{ page: kept, state: "?open", plays: "arrival" },
		{ page: kept, state: "", plays: "arrival" },
	];
	files["src/example/pages.json"] = {
		states,
		pages: { [kept]: {}, [skipped]: {} },
	};
	for (const page of [kept, skipped]) files["dist/" + page] = "<p>page</p>";
	for (const runner of ["presses", "motion"]) {
		files[`tests/${runner}/example.json`] = states.map((state, i) => ({
			...state,
			name: "scene " + i,
			steps: [{ key: "Enter" }],
		}));
	}
	files["changed.txt"] = kept + "\n";
	const root = makeTree(files);
	writeFixtureSiteRegistry(root, { includeAllSites: true, refresh: true });
	return root;
}

function run(root, runner, args, site = "example") {
	return spawnSync(
		process.execPath,
		[join(root, wrapper), runner, site, ...args],
		{ encoding: "utf8" },
	);
}

describe("sharded runner entry points", () => {
	after(removeTrees);
	const expected = {
		frames: "2 states, 2 compared, 0 differ, 0 unsteady, 0 broken",
		presses:
			"3 compared, 0 differ, 0 unsteady, 0 broken, 4 lines of sound heard",
		motion: "4 compared, 0 differ, 0 unsteady, 0 broken",
		geometry:
			"2 states, 2 state views, 0 data-field elements read, 0 unseen, 0 findings",
	};
	for (const runner of runners) {
		it(`${runner} assigns the filtered addresses to consecutive ports and totals actual work`, () => {
			const root = fixture();
			const result = run(root, runner, [
				"--shards=3",
				"--port=9200",
				"--views=360",
				"--at=0",
				"--sound",
				`--design=${join(root, "dist")}`,
				`--only=${join(root, "changed.txt")}`,
			]);
			assert.equal(result.status, 0, result.stderr + result.stdout);
			const visits = result.stdout
				.split("\n")
				.filter((line) => line.includes("visit "));
			assert.deepEqual([...new Set(visits)].sort(), [
				`[1/3] visit 9200 ${kept}`,
				`[2/3] visit 9201 ${kept}?open`,
			]);
			assert.equal(
				result.stdout.trim().split("\n").at(-1),
				`shards: 3/3 completed, ${expected[runner]}, exit 0`,
			);
		});
	}

	const addressCount =
		"built-addresses: 1 addresses selected, 2 views checked, 2 views measured, 0 Forest cases checked, 0 Balloon cases checked, 0 skipped, 0 kinds, 0 findings in 12 ms";
	const visitsOnlyCount = addressCount;
	const frameCount = "1 compared, 0 differ, 0 unsteady, 0 broken";
	const listedVisits = `
    const page = process.argv.includes('--shard=2/2') ? 'second' : 'index';
    for (const [width, height] of [[360, 740], [1440, 900]]) {
      const visit = { kind: 'view', product: 'cloudsoup', address: 'cloudsoup/' + page + '.html', width, height, action: 'registered view' };
      for (const status of ['planned', 'measured']) console.log('address observation: ' + JSON.stringify({ status, ...visit }));
      for (const word of [
        { ...visit, kind: 'interface words', action: 'interface words' },
      ]) for (const status of ['planned', 'measured']) console.log('address observation: ' + JSON.stringify({ status, ...word }));
    }
  `;

	function reported(
		body,
		args = ["--shards=2"],
		runner = "frames",
		site = runner === "addresses" ? "cloudsoup" : "example",
	) {
		const root = runner === "addresses" ? addressTree(site, [""]) : fixture();
		if (runner === "addresses") {
			writeFileSync(
				join(root, "tests/addresses/visibility/kinds.mjs"),
				readFileSync(
					new URL("../../addresses/visibility/kinds.mjs", import.meta.url),
				),
			);
			const index = site + "/index.html";
			const second = site + "/second.html";
			const pages =
				args.includes("--shards=2") || body.includes("const other")
					? [index, second]
					: [index];
			writeFileSync(
				join(root, "src", site, "pages.json"),
				JSON.stringify({
					pages: Object.fromEntries(pages.map((page) => [page, {}])),
					states: pages.map((page) => ({ page, state: "" })),
				}),
			);
		} else {
			mkdirSync(join(root, "src/neighbour"), { recursive: true });
			writeFileSync(
				join(root, "src/neighbour/pages.json"),
				JSON.stringify({ states: [] }),
			);
		}
		writeFileSync(join(root, "tests", runner, "run.mjs"), body);
		return run(root, runner, args, site);
	}

	it("totals the address runner’s current count line with observations even in grouped output", () => {
		const result = reported(
			`
      console.log('built-addresses scope: cloudsoup');
      ${listedVisits}
      console.log(${JSON.stringify(addressCount)});
    `,
			["--shards=2"],
			"addresses",
		);
		assert.equal(result.status, 0, result.stderr);
		assert.match(
			result.stdout,
			/2 addresses selected, 4 views checked, 4 views measured, 0 Forest cases checked, 0 Balloon cases checked, 0 skipped, 0 kinds, 0 findings/,
		);
		assert.doesNotMatch(result.stdout, /^\[.*address observation:/m);
	});

	for (const site of ["cloudsunset", "all"]) {
		for (const flags of [[], ["--list-all"]]) {
			it(`C02 rejects invented ${site} address identities ${flags.length ? "with" : "without"} listing`, () => {
				const root = addressTree("cloudsunset", ["#pinpoint"]);
				if (site === "all")
					for (const product of ["cloudballoon", "cloudforest", "cloudsoup"]) {
						const page = product + "/index.html";
						const directory = join(root, "src", product);
						mkdirSync(directory, { recursive: true });
						writeFileSync(
							join(directory, "pages.json"),
							JSON.stringify({
								pages: { [page]: {} },
								states: [{ page, state: "" }],
							}),
						);
					}
				writeFileSync(
					join(root, "tests/addresses/run.mjs"),
					`
          const shard = process.argv.find(arg => arg.startsWith('--shard=')).split('=')[1];
          const product = ${JSON.stringify(site === "all" ? "invented" : site)};
          for (const status of ['planned', 'measured']) {
            console.log('address observation: ' + JSON.stringify({ product, status, kind: 'view',
              address: product + '/invented.html?' + shard, width: 1, height: 1, action: 'invented' }));
          }
          console.log('built-addresses scope: ${site}');
          console.log('built-addresses: 1 addresses selected, 1 views checked, 1 views measured, 0 Forest cases checked, 0 Balloon cases checked, 0 skipped, 0 kinds, 0 findings in 1 ms');
        `,
				);
				const result = run(root, "addresses", ["--shards=2", ...flags], site);
				assert.equal(result.status, 3, result.stdout + result.stderr);
				assert.match(result.stderr, /unexpected address observation.*invented/);
			});
		}
	}

	it("C02 rejects undeclared geometry paths at a width outside the selected plan", () => {
		const root = fixture();
		writeFileSync(
			join(root, "tests/geometry/run.mjs"),
			`
      const shard = process.argv.find(arg => arg.startsWith('--shard=')).split('=')[1];
      console.log('MEASURED example/fictitious.html?' + shard + ' at 999');
      console.log('geometry: example: 1 states × 1 views, 0 data-field elements read, 0 unseen, 0 findings');
    `,
		);
		const result = run(root, "geometry", ["--shards=2", "--views=360"]);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/unexpected geometry observation example\/fictitious\.html/,
		);
	});

	it("R02 joins one terminal frame count per product and keeps the worst exit", () => {
		const result = reported(
			`
      console.log('== example: reference against build');
      console.log('1 states × 2 views = 2 compared, 1 differ, 0 unsteady, 0 broken, 1 slow (passed on a second take)');
      console.log('== neighbour: reference against build');
      console.log('3 compared, 0 differ, 0 unsteady, 0 broken');
      process.exitCode = 1;
    `,
			["--shards=2"],
			"frames",
			"all",
		);
		assert.equal(result.status, 1);
		assert.match(
			result.stdout,
			/2\/2 completed, 2 states, 10 compared, 2 differ, 0 unsteady, 0 broken, 2 slow, exit 1/,
		);
	});
	it("R02 refuses repeated plausible address summaries in each child", () => {
		const result = reported(
			`
      console.log('built-addresses scope: cloudsoup');
      console.log(${JSON.stringify(addressCount)});
      console.log(${JSON.stringify(addressCount)});
    `,
			["--shards=2"],
			"addresses",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/shard 1\/2: duplicate terminal count for cloudsoup/,
		);
		assert.match(
			result.stderr,
			/shard 2\/2: duplicate terminal count for cloudsoup/,
		);
		assert.match(result.stdout, /0\/2 completed.*exit 3/);
	});
	it("R02 refuses a terminal count attributed to a different product", () => {
		const result = reported(
			`
      console.log('built-addresses scope: neighbour');
      console.log(${JSON.stringify(addressCount)});
    `,
			["--shards=1"],
			"addresses",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(result.stderr, /unexpected terminal count for neighbour/);
		assert.match(result.stderr, /missing terminal count for cloudsoup/);
	});
	it("R02 refuses a repeated frame product even when the number of summaries matches", () => {
		const result = reported(
			`
      for (const product of ['example', 'example']) {
        console.log('== ' + product + ': reference against build');
        console.log(${JSON.stringify(frameCount)});
      }
    `,
			["--shards=1"],
			"frames",
			"all",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(result.stderr, /duplicate terminal count for example/);
		assert.match(result.stderr, /missing terminal count for neighbour/);
	});
	it("N048 counts two listed occurrences of one kind across distinct shard addresses", () => {
		const result = reported(
			`
      console.log('built-addresses scope: cloudsoup');
      ${listedVisits}
      console.error('FOUND cloudsoup cloudsoup/' + page + '.html 360x740 G3 html {"width":360,"scrollWidth":380}');
      console.log(${JSON.stringify(visitsOnlyCount.replace("0 kinds, 0 findings", "1 kinds, 1 findings"))});
      process.exitCode = 1;
    `,
			["--shards=2", "--list-all"],
			"addresses",
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/\[1\/2\] FOUND cloudsoup cloudsoup\/index\.html 360x740 G3 html/,
		);
		assert.match(
			result.stderr,
			/\[2\/2\] FOUND cloudsoup cloudsoup\/second\.html 360x740 G3 html/,
		);
		assert.match(result.stdout, /1 unique kind, 2 finding occurrences, exit 1/);
	});
	it("R02 diagnoses a duplicate that replaces a different measured address without changing the count", () => {
		const result = reported(
			`
      console.log('built-addresses scope: cloudsoup');
      const visit = { kind: 'view', product: 'cloudsoup', address: 'cloudsoup/index.html', width: 360, height: 740, action: 'registered view' };
      const other = { ...visit, address: 'cloudsoup/second.html' };
      for (const [status, visits] of [['planned', [visit, other]], ['measured', [visit, visit]]]) {
        for (const record of visits) console.log('address observation: ' + JSON.stringify({ status, ...record }));
      }
      console.log(${JSON.stringify(addressCount)});
    `,
			["--shards=1", "--list-all"],
			"addresses",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/duplicate measured observation.*cloudsoup\/index\.html/,
		);
		assert.match(
			result.stderr,
			/missing result for planned observation.*cloudsoup\/second\.html/,
		);
	});
	it("R02 refuses a clean exit that reports selected addresses but omits every visit", () => {
		const noVisits =
			"built-addresses: 1 addresses selected, 0 views checked, 0 views measured, 0 Forest cases checked, 0 Balloon cases checked, 0 skipped, 0 kinds, 0 findings in 12 ms";
		const result = reported(
			`
      console.log('built-addresses scope: cloudsoup');
      console.log(${JSON.stringify(noVisits)});
    `,
			["--shards=1", "--list-all"],
			"addresses",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(result.stderr, /missing result for planned observation/);
	});
	it("R02 refuses two different terminal outcomes for the same observation", () => {
		const result = reported(
			`
      console.log('built-addresses scope: cloudsoup');
      ${listedVisits}
      console.log('address observation: ' + JSON.stringify({
        kind: 'view', status: 'missing', product: 'cloudsoup', address: 'cloudsoup/' + page + '.html',
        width: 360, height: 740, action: 'registered view',
      }));
      console.log(${JSON.stringify(visitsOnlyCount)});
    `,
			["--shards=2", "--list-all"],
			"addresses",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/conflicting observation results.*cloudsoup\/index\.html/,
		);
		assert.match(
			result.stderr,
			/conflicting observation results.*cloudsoup\/second\.html/,
		);
	});
	it("R02 refuses a clean exit when a planned address failed to measure", () => {
		const result = reported(
			`
      console.log('built-addresses scope: cloudsoup');
      ${listedVisits.replace("['planned', 'measured']", "['planned', width === 360 ? 'missing' : 'measured']")}
      console.log(${JSON.stringify(visitsOnlyCount.replace("2 views measured", "1 views measured"))});
    `,
			["--shards=1", "--list-all"],
			"addresses",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/exit 0 with missing or failed address observations/,
		);
	});
	it("R02 refuses a Balloon action count unsupported by any case observations", () => {
		const product = "cloudballoon";
		const result = reported(
			`
      console.log('built-addresses scope: ${product}');
      ${listedVisits.replaceAll("cloudsoup", product)}
      console.log(${JSON.stringify(addressCount.replace("0 Balloon cases", "4 Balloon cases"))});
    `,
			["--shards=2", "--list-all"],
			"addresses",
			product,
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/missing result for planned observation.*play a quiz/,
		);
	});
	it("R02 refuses a geometry measurement credited to both shards", () => {
		const result = reported(
			`
      console.log('MEASURED example/first.html at 360');
      console.log('geometry: example: 1 states × 1 views, 0 data-field elements read, 0 unseen, 0 findings');
    `,
			["--shards=2", "--views=360"],
			"geometry",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/shard 2\/2: observation also credited to shard 1\/2.*example\/first\.html at 360/,
		);
	});
	it("R02 refuses a geometry summary without its measured view", () => {
		const result = reported(
			"console.log('geometry: example: 1 states × 1 views, 0 data-field elements read, 0 unseen, 0 findings')",
			["--shards=1", "--views=360"],
			"geometry",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(result.stderr, /0 geometry measurements for 1 selected views/);
	});
	it("R02 refuses malformed and misattributed address records alongside valid visits", () => {
		const result = reported(
			`
      console.log('built-addresses scope: cloudsoup');
      ${listedVisits}
      console.log('address observation: {');
      const visit = { kind: 'view', status: 'measured', product: 'cloudsoup', address: 'cloudsoup/index.html',
        width: 360, height: 740, action: 'registered view' };
      for (const patch of [
        { product: 'neighbour', address: 'neighbour/first.html' }, { address: 'neighbour/first.html' },
        { width: 0 }, { height: 1.5 }, { action: '' }, { status: 'finished' }, { kind: 'record' },
      ]) console.log('address observation: ' + JSON.stringify({ ...visit, ...patch }));
      console.log(${JSON.stringify(visitsOnlyCount)});
    `,
			["--shards=1", "--list-all"],
			"addresses",
		);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(result.stderr, /malformed address observation/);
		const rejected = result.stderr
			.split("\n")
			.filter((line) =>
				line.includes("unexpected address observation for cloudsoup"),
			);
		assert.equal(rejected.length, 7, result.stderr);
	});
	it("N048 labels grouped kind counts with their own shard instead of adding them", () => {
		const result = reported(
			`
      console.log('built-addresses scope: cloudsoup');
      ${listedVisits}
      console.log(${JSON.stringify(addressCount.replace("0 kinds, 0 findings", "1 kinds, 3 findings"))});
      process.exitCode = 1;
    `,
			["--shards=2"],
			"addresses",
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(result.stdout, /shard 1\/2: 1 kinds, grouped output/);
		assert.match(result.stdout, /shard 2\/2: 1 kinds, grouped output/);
		assert.match(result.stdout, /6 findings, exit 1/);
		assert.doesNotMatch(result.stdout, /2 kinds/);
	});
	it("reports partial totals when one shard fails or omits its count line", () => {
		for (const exit of [0, 2, 3]) {
			const result = reported(`
        if (process.argv.includes('--shard=2/2')) process.exitCode = ${exit};
        else {
          console.log('== example: reference against build');
          console.log(${JSON.stringify(frameCount)});
        }
      `);
			assert.equal(result.status, exit || 3);
			assert.match(result.stdout, /1\/2 completed, 1 compared/);
			assert.match(result.stderr, /shard 2\/2/);
		}
	});
	it("rejects overlapping shard options and port ranges outside 1..65535", () => {
		for (const args of [
			["--shards=2", "--port=65535"],
			["--shards=0"],
			["--shards=2", "--shard=1/2"],
		]) {
			assert.equal(
				reported('throw new Error("unexpected launch")', args).status,
				2,
			);
		}
	});
	it("defaults to consecutive shard ports from 9250", () => {
		const result = reported(`
      console.log(process.argv.find(arg => arg.startsWith('--port=')));
      console.log('== example: reference against build');
      console.log(${JSON.stringify(frameCount)});
    `);
		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, /^\[1\/2\] --port=9250$/m);
		assert.match(result.stdout, /^\[2\/2\] --port=9251$/m);
	});
	it("N047 requires the final site to finish even if an earlier site printed a count line", () => {
		const result = reported(`
      console.log('== example: reference against build');
      console.log(${JSON.stringify(frameCount)});
      console.log('== second site');
    `);
		assert.equal(result.status, 3);
		assert.match(result.stdout, /0\/2 completed, 2 compared/);
		assert.match(result.stderr, /missing final count/);
	});

	it("N041 keeps the failed phone visit and measures its desktop twin", () => {
		const result = runAddresses(
			addressTree("cloudsoup", ["?case=broken"]),
			"cloudsoup",
			["--list-all"],
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/cloudsoup\/index\.html\?case=broken 360x740 registered address check — measurement unavailable/,
		);
		assert.match(
			result.stdout,
			/2 addresses selected, 4 views checked, 3 views measured/,
		);
		assert.deepEqual(
			addressObservations(result, "missing", "registered view"),
			[["cloudsoup/index.html?case=broken", 360, 740]],
		);
		assert.ok(
			addressObservations(result, "measured", "registered view").some(
				(observation) =>
					observation[0] === "cloudsoup/index.html?case=broken" &&
					observation[1] === 1440,
			),
		);
	});

	it("N042 partitions every narrow Balloon address at its configured dimensions exactly once", () => {
		const product = "cloudballoon";
		const root = addressTree(product, [
			"?state=right",
			"?state=longest-pair",
			"?state=right&q=6",
			"?state=wrong",
		]);
		const serial = runAddresses(root, product, ["--plan"]);
		const parts = ["1/2", "2/2"].map((shard) =>
			runAddresses(root, product, ["--plan", "--shard=" + shard]),
		);
		for (const result of [serial, ...parts])
			assert.equal(result.status, 0, result.stdout + result.stderr);
		const visits = (result) =>
			addressObservations(result, "planned", "Balloon narrow view");
		const expected = [
			["cloudballoon/index.html?state=longest-pair", 430, 300],
			["cloudballoon/index.html?state=right", 320, 568],
			["cloudballoon/index.html?state=right&q=6", 320, 568],
			["cloudballoon/index.html?state=wrong", 320, 568],
		];
		assert.deepEqual(visits(serial), expected);
		assert.deepEqual(parts.flatMap(visits).sort(), [...expected].sort());
		const measured = ["1/2", "2/2"].map((shard) =>
			runAddresses(root, product, ["--list-all", "--shard=" + shard]),
		);
		for (const result of measured)
			assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.deepEqual(
			measured
				.flatMap((result) =>
					addressObservations(result, "measured", "Balloon narrow view"),
				)
				.sort(),
			[...expected].sort(),
		);
	});

	it("C12 flushes the complete current all-product registry to a delayed pipe", async () => {
		const plan = await planAddresses("all");
		const due = plan.observations.filter(({ reason }) => reason);
		const script = fileURLToPath(
			new URL("../../addresses/run.mjs", import.meta.url),
		);
		const child = spawn(
			process.execPath,
			[script, "all", "--plan", "--list-all"],
			{
				stdio: ["ignore", "pipe", "inherit"],
			},
		);
		const exited = once(child, "exit");
		await Promise.race([exited, delay(300)]);
		const chunks = [];
		for await (const chunk of child.stdout) chunks.push(chunk);
		assert.deepEqual(await exited, [0, null]);
		const lines = Buffer.concat(chunks).toString().trimEnd().split("\n");
		assert.equal(
			lines.filter((line) => line.startsWith("address observation: ")).length,
			plan.observations.length + due.length,
		);
		assert.equal(
			lines.at(-1),
			`built-addresses plan: all, ${plan.selected} addresses, ${plan.visits.length} required visit observations`,
		);
	});

	it("C03 measures each applicable key and names a failed word view at its own width", () => {
		const root = addressTree("cloudsoup", ["?dialog=about"]);
		writeFileSync(
			join(root, "src/cloudsoup/pages.json"),
			JSON.stringify({
				pages: { "cloudsoup/index.html": {} },
				states: [
					{ page: "cloudsoup/index.html", state: "?dialog=about" },
					{ page: "cloudsoup/index.html", state: "#unreadable" },
				],
			}),
		);
		const result = runAddresses(root, "cloudsoup", ["--list-all"]);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/cloudsoup\/index\.html#unreadable .*width 360.*the browser read no text or content/,
		);
		assert.match(
			result.stdout,
			/interface-word states: 3 states selected, 6 views checked, 5 views measured/,
		);
		for (const action of ["Space closes About", "Escape closes About"]) {
			assert.deepEqual(addressObservations(result, "measured", action), [
				["cloudsoup/index.html?dialog=about", 360, 740],
				["cloudsoup/index.html?dialog=about", 1440, 900],
			]);
		}
		assert.deepEqual(
			result.stdout.split("\n").filter((line) => line.startsWith("key ")),
			[
				'key " " 360 ?dialog=about',
				'key "Escape" 360 ?dialog=about',
				'key " " 1440 ?dialog=about',
				'key "Escape" 1440 ?dialog=about',
			],
		);
		assert.deepEqual(
			addressObservations(result, "missing", "interface words"),
			[["cloudsoup/index.html#unreadable", 360, 740]],
		);
		assert.ok(
			addressObservations(result, "measured", "interface words").some(
				([address, width]) =>
					address === "cloudsoup/index.html#unreadable" && width === 1440,
			),
		);
	});

	it("C03 records each Forest viewport and restores the phone before the next case", () => {
		const root = addressTree("cloudforest", [""], {
			forest: `
      import assert from 'node:assert/strict';
      export const forestCases = page => [{
        name: 'several views of the table',
        steps: [
          { width: 360, height: 740, mobile: false }, { width: 360, height: 700, mobile: false },
          { width: 1440, height: 700, mobile: false }, { width: 1440, height: 900, mobile: false },
        ].map((view, index) => ({ view, async run(visited) {
          const { width, height, mobile } = page.observedViewport;
          assert.deepEqual({ width, height, mobile }, view);
          assert.equal(visited, index === 0 ? undefined : index);
          console.log('table view', index);
          return index + 1;
        } })),
      }, {
        name: 'next case starts on the phone',
        async run() { assert.equal(page.observedViewport.width, 360); },
      }];
    `,
		});
		const result = runAddresses(root, "cloudforest", ["--list-all"]);
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.deepEqual(
			addressObservations(result, "measured", "several views of the table"),
			[
				[360, 740],
				[360, 700],
				[1440, 700],
				[1440, 900],
			].map(([width, height]) => ["cloudforest/index.html", width, height]),
		);
		assert.deepEqual(
			result.stdout
				.split("\n")
				.filter((line) => line.startsWith("table view ")),
			["table view 0", "table view 1", "table view 2", "table view 3"],
		);
		assert.deepEqual(
			addressObservations(result, "measured", "next case starts on the phone"),
			[["cloudforest/index.html", 360, 740]],
		);
		assert.match(result.stdout, /2 Forest cases checked/);
	});

	it("C03 names the failed Forest viewport and still runs the next case on the phone", () => {
		const root = addressTree("cloudforest", [""], {
			forest: `
      import assert from 'node:assert/strict';
      export const forestCases = page => [{
        name: 'broken desktop action',
        steps: [{ view: { width: 1440, height: 900, mobile: false }, async run() {
          await page.open('file:///dist/cloudforest/index.html?state=played');
          throw new Error('A desktop action failed');
        } }],
      }, {
        name: 'phone after failure',
        async run() { assert.equal(page.observedViewport.width, 360); },
      }];
    `,
		});
		const result = runAddresses(root, "cloudforest", ["--list-all"]);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.deepEqual(
			addressObservations(result, "failed", "broken desktop action"),
			[["cloudforest/index.html", 1440, 900]],
		);
		assert.deepEqual(
			addressObservations(result, "measured", "phone after failure"),
			[["cloudforest/index.html", 360, 740]],
		);
		assert.match(
			result.stderr,
			/cloudforest file:\/\/\/dist\/cloudforest\/index\.html\?state=played 1440x900 address case broken desktop action: A desktop action failed/,
		);
	});

	it("N043 the shard with Balloon home runs each home-bound action once at both widths", () => {
		const product = "cloudballoon";
		const root = addressTree(product, ["?state=right"]);
		const one = runAddresses(root, product, ["--list-all", "--shard=1/2"]);
		const two = runAddresses(root, product, ["--list-all", "--shard=2/2"]);
		const serial = runAddresses(root, product, ["--list-all"]);
		for (const result of [one, two, serial])
			assert.equal(result.status, 0, result.stdout + result.stderr);
		const plays = (result) =>
			addressObservations(result, "measured", "play a quiz");
		assert.deepEqual(plays(one), [
			["cloudballoon/index.html", 360, 740],
			["cloudballoon/index.html", 1440, 900],
		]);
		assert.deepEqual(plays(two), []);
		assert.deepEqual(plays(serial), plays(one));
		const reached = [...one.stdout.matchAll(/^address observation: (.+)$/gm)]
			.map(([, line]) => JSON.parse(line))
			.filter(
				(row) => row.action === "play a quiz" && row.status === "measured",
			)
			.map((row) => new URL(row.reachedAddress).search);
		assert.deepEqual(reached, ["?state=played", "?state=played"]);
		assert.deepEqual(
			addressObservations(one, "attempted", "play a quiz"),
			plays(one),
		);
		assert.match(one.stdout, /4 Balloon cases checked/);
		assert.match(two.stdout, /0 Balloon cases checked/);
		const plan = runAddresses(root, product, ["--plan"]);
		assert.equal(plan.status, 0, plan.stdout + plan.stderr);
		assert.deepEqual(
			addressObservations(plan, "planned", "play a quiz"),
			plays(serial),
		);
		assert.match(
			plan.stdout,
			/built-addresses plan: cloudballoon, 2 addresses, 11 required visit observations\n$/,
		);
		const joined = run(
			root,
			"addresses",
			["--shards=2", "--list-all"],
			product,
		);
		assert.equal(joined.status, 0, joined.stderr + joined.stdout);
		assert.match(
			joined.stdout,
			/2\/2 completed, 2 addresses selected, 5 views checked, 5 views measured, 0 Forest cases checked, 4 Balloon cases checked/,
		);
	});

	it("N044 exercises the Forest comparison once when both builds are supplied and records a named due case otherwise", () => {
		const product = "cloudforest";
		const action =
			"both builds can confirm a choice and leave the answer window";
		const root = addressTree(product, ["?state=paused"], {
			forest: `
      export const forestCases = (page, { built, previousBuild }) => [{
        name: ${JSON.stringify(action)}, skip: !previousBuild && 'set FOREST_TEST_PREVIOUS_BUILD',
        async run() { console.log('compared', previousBuild, 'against', built); }
      }];
    `,
		});
		const complete = runAddresses(root, product, ["--list-all"], {
			...process.env,
			FOREST_TEST_PREVIOUS_BUILD: "/previous/forest",
			FOREST_TEST_BUILD: "/current/forest",
		});
		const due = runAddresses(root, product, ["--list-all"], {
			...process.env,
			FOREST_TEST_PREVIOUS_BUILD: "",
		});
		for (const result of [complete, due])
			assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.deepEqual(addressObservations(complete, "measured", action), [
			["cloudforest/index.html", 360, 740],
		]);
		assert.match(
			complete.stdout,
			/^compared \/previous\/forest against \/current\/forest$/m,
		);
		assert.match(
			complete.stdout,
			/1 Forest cases checked, 0 Balloon cases checked, 0 skipped/,
		);
		assert.deepEqual(addressObservations(due, "due", action), [
			["cloudforest/index.html", 360, 740],
		]);
		assert.match(
			due.stdout,
			/^SKIP both builds can confirm a choice and leave the answer window: set FOREST_TEST_PREVIOUS_BUILD$/m,
		);
		assert.match(
			due.stdout,
			/0 Forest cases checked, 0 Balloon cases checked, 1 skipped/,
		);
	});

	it("validates the product and accepts only whole debugging ports in the TCP range", () => {
		const product = "cloudballoon";
		const root = addressTree(product, [""]);
		for (const port of ["1", "65535"]) {
			const result = runAddresses(root, product, ["--plan", "--port=" + port]);
			assert.equal(result.status, 0, result.stdout + result.stderr);
		}
		for (const port of ["0", "65536", "1.5"]) {
			const result = runAddresses(root, product, ["--plan", "--port=" + port]);
			assert.equal(result.status, 2);
			assert.match(result.stderr, /built-addresses: invalid debugging port/);
		}
		for (const args of [
			["missing", "--plan"],
			[product, "extra", "--plan"],
		]) {
			const result = runAddresses(root, args[0], args.slice(1));
			assert.equal(result.status, 2);
			assert.match(result.stderr, /built-addresses: choose all or one of/);
		}
	});

	it("N045 retains the desktop width, reached address and action when the phone succeeds", () => {
		const product = "cloudsoup";
		const action = "open the recorded section";
		const root = addressTree(product, [""], {
			soup: `
      export const soupCases = ({ page }) => [{
        name: ${JSON.stringify(action)},
        async run() {
          await page.open('file:///dist/cloudsoup/storage/index.html#bucket');
          if (page.observedViewport.width === 1440) throw new Error('expected named section');
        }
      }];
    `,
		});
		const result = runAddresses(root, product, ["--list-all"]);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.deepEqual(addressObservations(result, "measured", action), [
			["cloudsoup/index.html", 360, 740],
		]);
		assert.deepEqual(addressObservations(result, "failed", action), [
			["cloudsoup/index.html", 1440, 900],
		]);
		assert.match(
			result.stderr,
			/cloudsoup file:\/\/\/dist\/cloudsoup\/storage\/index\.html#bucket 1440x900 address case open the recorded section: expected named section/,
		);
	});

	it("N046 reports a literal malformed fragment and continues to the exact lawful target", () => {
		const product = "cloudsoup";
		const result = runAddresses(
			addressTree(product, ["#bad%ZZ", "#exact%20target"]),
			product,
			["--list-all"],
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stderr,
			/cloudsoup\/index\.html#bad%ZZ 360x740 registered address check — URI malformed/,
		);
		assert.deepEqual(
			addressObservations(result, "measured", "registered view").filter(
				([address]) => address.includes("#"),
			),
			[
				["cloudsoup/index.html#exact%20target", 360, 740],
				["cloudsoup/index.html#exact%20target", 1440, 900],
			],
		);
	});
});
