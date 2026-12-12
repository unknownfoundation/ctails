// Run the normal entry points against two planted roots and a page double in place of the browser module.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	symlinkSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parse, walk } from "../../../scripts/check/html.mjs";
import { reportFixture } from "../../lib/report-fixture.mjs";
import { writeReview } from "../../lib/review-page.mjs";
import { ROOT } from "../../lib/roots.mjs";
import { copySourceFiles } from "../checks/tree.mjs";
import { folder, frame } from "./review-fixture.mjs";

const state = { page: "site/page.html", state: "?open", plays: "slide" };
const scene = { ...state, name: "play", steps: [{ press: "button" }] };
const cases = [
	{
		runner: "frames",
		steps: ["frame 1", "frame 2"],
		counts: "1 compared, 1 differ, 0 unsteady, 0 broken",
		flags: [],
	},
	{
		runner: "presses",
		steps: ["play, step 1", "press 1 (button · Play · )"],
		counts: "3 compared, 2 differ, 0 unsteady, 0 broken",
		flags: ["--sound"],
	},
	{
		runner: "motion",
		steps: ["site/page.html?open, 0 ms", "site/page.html?open, 300 ms"],
		counts: "2 compared, 2 differ, 0 unsteady, 0 broken",
		flags: ["--no-scenes", "--at=0,300"],
	},
];

function plant(dir, runner) {
	const copy = (path) => {
		mkdirSync(dirname(join(dir, path)), { recursive: true });
		copyFileSync(join(ROOT, path), join(dir, path));
	};
	copy("tests/" + runner + "/run.mjs");
	if (runner === "frames") {
		copy("tests/frames/same.mjs");
		copy("tests/frames/sunset-settle.mjs");
		copy("tests/frames/states.mjs");
	}
	copy("tests/lib/roots.mjs");
	copy("tests/lib/build-reference.mjs");
	copy("scripts/build/places.mjs");
	copySourceFiles(dir);
	copy("tests/lib/selection.mjs");
	if (!existsSync(join(dir, "tests/lib/browser.mjs"))) {
		for (const name of ["pixels", "review-index"])
			symlinkSync(
				join(ROOT, "tests/lib", name + ".mjs"),
				join(dir, "tests/lib", name + ".mjs"),
			);
		symlinkSync(
			fileURLToPath(new URL("./review-browser.mjs", import.meta.url)),
			join(dir, "tests/lib/browser.mjs"),
		);
	}
	for (const root of ["design", "dist"]) {
		const page = join(dir, root, state.page);
		mkdirSync(dirname(page), { recursive: true });
		writeFileSync(page, "<p>Planted page</p>");
	}
	mkdirSync(join(dir, "src/site"), { recursive: true });
	writeFileSync(
		join(dir, "src/site/pages.json"),
		JSON.stringify({ states: [state], pages: { [state.page]: {} } }),
	);
	if (runner === "presses")
		writeFileSync(
			join(dir, "tests/presses/site.json"),
			JSON.stringify([scene]),
		);
}

function measure(t, runner, browserCode, flags) {
	const dir = folder(t);
	const out = reportFixture(t, "frames");
	plant(dir, runner);
	const browserPath = join(dir, "tests/lib/browser.mjs");
	unlinkSync(browserPath);
	writeFileSync(
		browserPath,
		`
    import { frame } from ${JSON.stringify(new URL("./review-fixture.mjs", import.meta.url).href)};
    export const sleep = async () => {};
    export const viewsOf = value => value.split(',').map(width => [width, Number(width), 1]);
    export function browser(_port, options) {
      if (${Boolean(browserCode.sunset)} && !options.softwareRaster) throw new Error('Sunset frame test needs software rasterization');
      const opens = new Map();
      let url, capture, moment, sunsetReady;
      const reference = () => new URL(url).pathname.includes('/design/');
      const changes = () => ${browserCode.changes ?? "false"};
      return {
        load(address) {
          url = address;
          sunsetReady = false;
          capture = (opens.get(url) ?? 0) + 1;
          opens.set(url, capture);
          console.log('take', reference() ? 'A' : 'B', capture);
          return ${browserCode.loads ?? "true"};
        },
        js(expression) {
          if (expression === 'location.href') return url;
          if (expression === 'Math.round(window.scrollY)') return 0;
          if (expression.startsWith('getComputedStyle(document.body)')) return false;
          if (expression.includes('settleSunsetFrame')) {
            sunsetReady = true;
            return true;
          }
          if (expression.includes('querySelectorAll')) return ${browserCode.controls ?? '["button · Play · "]'};
          return 1;
        },
        frame() { return frame([0, changes() ? 255 : 0, 0]); },
        hold(at) { moment = at; console.log('held', at); return 1; },
        press() { console.log('pressed'); return true; },
        heard() { return [reference() ? 'tone A' : 'tone B']; },
        act() {}, errors: () => ${browserCode.errors ?? "[]"}, animations: () => ['slide'], close() {},
      };
    }
  `,
	);
	if (browserCode.state) {
		const candidate = { ...state, state: browserCode.state };
		mkdirSync(join(dir, "src/site"), { recursive: true });
		writeFileSync(
			join(dir, "src/site/pages.json"),
			JSON.stringify({ states: [candidate], pages: { [state.page]: {} } }),
		);
	}
	const view = "--views=" + (browserCode.width ?? 3);
	const entry = browserCode.sunset
		? [
				"same.mjs",
				"9250",
				join(dir, "design"),
				join(dir, "dist"),
				join(dir, "src/site/pages.json"),
				"--site=cloudsunset",
			]
		: ["run.mjs", "site", "--design=" + join(dir, "design")];
	const [script, ...operands] = entry;
	const result = spawnSync(
		process.execPath,
		[
			join(dir, "tests", runner, script),
			...operands,
			view,
			"--out=" + out,
			...flags,
		],
		{ encoding: "utf8" },
	);
	assert.equal(
		result.status,
		browserCode.status ?? 1,
		result.stdout + result.stderr,
	);
	return {
		output: result.stdout,
		out,
		pairs: JSON.parse(readFileSync(join(out, "index.json"))).pairs,
	};
}

describe("review runners", () => {
	it("C11 settles the Sunset registered arrival before every frame take", (t) => {
		const { output, pairs } = measure(
			t,
			"frames",
			{
				sunset: true,
				state: "#pinpoint",
				changes: "reference() && capture % 2 && !sunsetReady",
				status: 0,
			},
			["--frames=1"],
		);
		assert.match(output, /1 compared, 0 differ, 0 unsteady, 0 broken/);
		assert.deepEqual(
			output.split("\n").filter((line) => line.startsWith("take ")),
			["take A 1", "take B 1", "take A 2"],
		);
		assert.deepEqual(pairs, []);
	});

	it("C11 refuses a Sunset candidate whose first settled capture differs from its next", (t) => {
		const { output, pairs } = measure(
			t,
			"frames",
			{
				sunset: true,
				state: "#pinpoint",
				changes: "!reference() && capture === 1",
			},
			["--frames=1"],
		);
		assert.match(output, /UNSTEADY .*the candidate differs from itself/);
		assert.match(output, /1 compared, 0 differ, 1 unsteady, 0 broken/);
		assert.equal(pairs.length, 1);
	});

	it("N049 locates a stable one-pixel difference at the selected address and width", (t) => {
		const { output, pairs } = measure(
			t,
			"frames",
			{ changes: "!reference()" },
			["--frames=1"],
		);
		assert.match(
			output,
			/DIFFERS {2}site\/page\.html\?open at 3: frame 1, 1 pixel/,
		);
		assert.match(output, /1 compared, 1 differ, 0 unsteady, 0 broken/);
		assert.deepEqual(
			output.split("\n").filter((line) => line.startsWith("take ")),
			["take A 1", "take B 1", "take A 2", "take B 2", "take A 3"],
		);
		assert.deepEqual(
			pairs.map(({ state, width, pixels }) => [state, width, pixels]),
			[["site/page.html?open", 3, 1]],
		);
	});

	it("N050 refuses an unsteady reference even when its first frame matched the candidate", (t) => {
		const { output, pairs } = measure(
			t,
			"frames",
			{ changes: "reference() && capture > 1" },
			["--frames=1"],
		);
		assert.match(
			output,
			/UNSTEADY site\/page\.html\?open at 3: the source differs from itself/,
		);
		assert.match(output, /1 compared, 0 differ, 1 unsteady, 0 broken/);
		assert.deepEqual(
			pairs.map(({ state, width, kind, pixels }) => [
				state,
				width,
				kind,
				pixels,
			]),
			[["site/page.html?open", 3, "unsteady", 1]],
		);
	});

	it("N050 verifies the slower reference again before accepting a matching retake", (t) => {
		const { output, pairs } = measure(
			t,
			"frames",
			{ changes: "reference() && capture !== 2" },
			["--frames=1"],
		);
		assert.match(output, /1 compared, 0 differ, 1 unsteady, 0 broken/);
		assert.doesNotMatch(output, /a slow state/);
		assert.deepEqual(
			pairs.map(({ kind, pixels }) => [kind, pixels]),
			[["unsteady", 1]],
		);
	});

	it("N050 credits a slow state when the settled candidate and both settled references agree", (t) => {
		const { output, pairs } = measure(
			t,
			"frames",
			{ changes: "!reference() && capture === 1", status: 0 },
			["--frames=1"],
		);
		assert.match(
			output,
			/1 compared, 0 differ, 0 unsteady, 0 broken, 1 slow \(passed on a second take\)/,
		);
		assert.deepEqual(pairs, []);
	});

	it("N050 refuses an unreadable reference on the required second load", (t) => {
		const { output, pairs } = measure(
			t,
			"frames",
			{ loads: "!reference() || capture === 1" },
			["--frames=1"],
		);
		assert.match(output, /BROKEN .*A failed on a second load/);
		assert.match(output, /1 compared, 0 differ, 0 unsteady, 1 broken/);
		assert.deepEqual(pairs, []);
	});

	it("N050 refuses a slow retake with a script error", (t) => {
		const { output, pairs } = measure(
			t,
			"frames",
			{
				changes: "!reference() && capture === 1",
				errors: "reference() && capture === 3 ? ['script error'] : []",
			},
			["--frames=1"],
		);
		assert.match(output, /BROKEN .*a retake failed/);
		assert.match(output, /1 compared, 0 differ, 0 unsteady, 1 broken/);
		assert.deepEqual(pairs, []);
	});

	it("N051 refuses to press a different control when a fresh load reorders the list", (t) => {
		const play = "button · Play · ";
		const quit = "button · Quit · ";
		const controls = `capture === 1 ? ${JSON.stringify([play, quit])} : ${JSON.stringify([quit, play])}`;
		const { output, pairs } = measure(t, "presses", { controls }, [
			"--no-scenes",
		]);
		assert.match(
			output,
			/UNSTEADY .*press 1 \(button · Play · \).*listing "button · Play · ", reload "button · Quit · "/,
		);
		assert.doesNotMatch(output, /^pressed$/m);
		assert.match(output, /2 compared, 0 differ, 1 unsteady, 0 broken/);
		assert.deepEqual(
			pairs.map(({ kind, step }) => [kind, step]),
			[["unsteady", "press 1 (button · Play · )"]],
		);
	});

	it("N052 names the first changed sound when the pixels after a press agree", (t) => {
		const { output, pairs } = measure(t, "presses", {}, [
			"--sound",
			"--no-scenes",
		]);
		assert.match(
			output,
			/DIFFERS .*the sound at line 1 of 1 and 1: A "tone A", B "tone B"/,
		);
		assert.match(
			output,
			/2 compared, 1 differ, 0 unsteady, 0 broken; 3 lines of sound heard/,
		);
		assert.deepEqual(
			pairs.map(({ step, pixels }) => [step, pixels]),
			[["press 1 (button · Play · )", 0]],
		);
	});

	it("N053 finds the changed middle instant while the first and last instants agree", (t) => {
		const { output, pairs } = measure(
			t,
			"motion",
			{ changes: "!reference() && moment === 300" },
			["--at=0,300,900", "--no-scenes"],
		);
		assert.match(output, /DIFFERS .*300 ms/);
		assert.doesNotMatch(output, /DIFFERS .* (?:0|900) ms/);
		assert.match(output, /^held 0$/m);
		assert.match(output, /^held 900$/m);
		assert.match(output, /3 compared, 1 differ, 0 unsteady, 0 broken/);
		assert.deepEqual(
			pairs.map(({ state, width, step, pixels }) => [
				state,
				width,
				step,
				pixels,
			]),
			[["site/page.html?open", 3, "site/page.html?open, 300 ms", 1]],
		);
	});

	it("SV.03 removes the loader fixture when the supplied script cannot be read", (t) => {
		const scratch = folder(t);
		const loader = join(scratch, "missing-loader.js");
		const result = spawnSync(
			process.execPath,
			[join(ROOT, "tests/loader/run.mjs"), "--loader=" + loader],
			{
				encoding: "utf8",
				env: { ...process.env, TMPDIR: scratch, TMP: scratch, TEMP: scratch },
			},
		);
		assert.equal(result.status, 3, result.stderr + result.stdout);
		assert.ok(result.stderr.includes("missing-loader.js"));
		assert.deepEqual(readdirSync(scratch), []);
	});

	it("N055 restores the advertised bytes for retry and puts the integrity plant back afterwards", async (t) => {
		const { tamperedPart } = await import("../../loader/run.mjs");
		assert.equal(typeof tamperedPart, "function");
		const file = join(folder(t), "tampered.js");
		const broken = "unadvertised bytes";
		const correct = "the advertised bytes";
		writeFileSync(file, broken);
		let requests = 0;
		let ready = false;
		const calls = new Map([
			['requestsOf("tampered.js")', () => requests],
			['shownState("tampered")', () => (ready ? "ready" : "failed")],
			['shownRetry("tampered")', () => !ready],
			['shownReason("tampered")', () => "checksum differs"],
			[
				'askFor("tampered").then((result) => JSON.stringify(result))',
				() => {
					if (ready)
						return JSON.stringify({
							state: "ready",
							name: "tampered",
							content: { questions: ["four"] },
						});
					assert.equal(readFileSync(file, "utf8"), broken);
					requests++;
					return JSON.stringify({
						state: "failed",
						name: "tampered",
						reason: "checksum differs",
					});
				},
			],
		]);
		const page = {
			js(expression) {
				assert.ok(calls.has(expression), expression);
				return calls.get(expression)();
			},
			press(expression) {
				assert.equal(
					expression,
					'document.querySelector("[data-part=\\"tampered\\"] button")',
				);
				assert.equal(readFileSync(file, "utf8"), correct);
				ready = true;
				requests++;
				return true;
			},
		};
		const origin = {
			hitsOf(name) {
				assert.equal(name, "tampered.js");
				return requests;
			},
		};
		await tamperedPart({
			page,
			origin,
			planted: { tamperedFile: file, tamperedText: correct, wrongText: broken },
		});
		assert.equal(requests, 2);
		assert.equal(readFileSync(file, "utf8"), broken);
	});

	it("N057 names the unreadable PNG and still censuses the readable frame", (t) => {
		const dir = folder(t);
		writeFileSync(
			join(dir, "good-360.png"),
			frame(Array.from({ length: 360 }, (_, index) => index % 256)),
		);
		const script = join(ROOT, "scripts/look/frames-census.mjs");
		const census = () =>
			spawnSync(process.execPath, [script, dir], { encoding: "utf8" });
		const clean = census();
		assert.equal(clean.status, 0, clean.stderr + clean.stdout);
		assert.equal(clean.stdout, "frames-census: 1 frames read, 0 findings\n");
		writeFileSync(join(dir, "broken-360.png"), "not a PNG");
		const mixed = census();
		assert.equal(mixed.status, 1, mixed.stderr + mixed.stdout);
		assert.equal(
			mixed.stdout,
			"broken-360.png: unreadable (not a PNG)\nframes-census: 2 frames read, 1 findings\n",
		);
	});

	it("N058 keeps equal frame filenames with their own view, state and image pair", (t) => {
		const first = measure(
			t,
			"frames",
			{ changes: "!reference()", state: "?open", width: 3 },
			["--frames=1"],
		);
		const second = measure(
			t,
			"frames",
			{ changes: "reference()", state: "?closed", width: 4 },
			["--frames=1"],
		);
		for (const [result, address, width, left, right] of [
			[first, "site/page.html?open", "3", frame([0, 0, 0]), frame([0, 255, 0])],
			[
				second,
				"site/page.html?closed",
				"4",
				frame([0, 255, 0]),
				frame([0, 0, 0]),
			],
		]) {
			assert.match(
				writeReview(result.out),
				/^review: 1 pairs, 1 groups, 0 omitted\b/,
			);
			const nodes = [
				...walk(parse(readFileSync(join(result.out, "review.html"), "utf8"))),
			];
			const section = nodes.find((node) => node.name === "section");
			assert.deepEqual(
				[section.attributes["data-state"], section.attributes["data-width"]],
				[address, width],
			);
			const images = nodes
				.filter((node) => node.name === "img")
				.map((node) => node.attributes.src);
			assert.deepEqual(images, [
				"pair-1-A.png",
				"pair-1-B.png",
				"pair-1-diff.png",
			]);
			assert.deepEqual(readFileSync(join(result.out, images[0])), left);
			assert.deepEqual(readFileSync(join(result.out, images[1])), right);
		}
	});

	it("collects filtered frame shards in one review under the same site and byte limit", (t) => {
		const dir = folder(t),
			out = reportFixture(t, "frames");
		plant(dir, "frames");
		const other = "site/other.html",
			unsampled = "site/unsampled.html";
		const states = [
			state,
			{ ...state, state: "?closed" },
			{ ...state, page: other },
			{ ...state, page: unsampled },
		];
		mkdirSync(join(dir, "src/site"), { recursive: true });
		writeFileSync(
			join(dir, "src/site/pages.json"),
			JSON.stringify({
				states,
				pages: { [state.page]: {}, [other]: {}, [unsampled]: {} },
			}),
		);
		const sample = join(dir, "sample.json");
		writeFileSync(
			sample,
			JSON.stringify([{ page: state.page }, { page: other }]),
		);
		copyFileSync(
			join(ROOT, "tests/lib/shards.mjs"),
			join(dir, "tests/lib/shards.mjs"),
		);
		const result = spawnSync(
			process.execPath,
			[
				join(dir, "tests/lib/shards.mjs"),
				"frames",
				"site",
				"--shards=3",
				"--sample=" + sample,
				"--only=" + [state.page, unsampled].join(","),
				"--design=" + join(dir, "design"),
				"--views=3",
				"--out=" + out,
				"--max-bytes=65536",
			],
			{ encoding: "utf8" },
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/3\/3 completed, 2 states, 2 compared, 2 differ, 0 unsteady, 0 broken, exit 1/,
		);
		const { pairs, omitted, limit } = JSON.parse(
			readFileSync(join(out, "index.json")),
		);
		assert.equal(limit, 65536);
		assert.equal(omitted, 0);
		assert.deepEqual(
			pairs.map((p) => [p.site, p.state, p.step]).sort(),
			states
				.slice(0, 2)
				.flatMap((s) =>
					["frame 1", "frame 2"].map((step) => [
						"site",
						s.page + s.state,
						step,
					]),
				)
				.sort(),
		);
		assert.match(writeReview(out), /^review: 4 pairs, 1 groups, 0 omitted\b/);
		t.diagnostic(
			result.stdout.trim().split("\n").at(-1) +
				" (planted exit " +
				result.status +
				")",
		);
	});

	for (const { runner, flags, steps, counts } of cases) {
		it(
			runner +
				" indexes every planted difference and preserves its failing count",
			(t) => {
				const dir = folder(t),
					out = reportFixture(t, "frames");
				plant(dir, runner);
				const result = spawnSync(
					process.execPath,
					[
						join(dir, "tests", runner, "run.mjs"),
						"site",
						"--root=" + dir,
						"--design=" + join(dir, "design"),
						"--views=3",
						"--out=" + out,
						...flags,
					],
					{ encoding: "utf8" },
				);
				assert.equal(result.status, 1, result.stdout + result.stderr);
				assert.ok(result.stdout.includes(counts), result.stdout);
				const { pairs } = JSON.parse(readFileSync(join(out, "index.json")));
				assert.deepEqual(
					pairs.map((p) => p.step),
					steps,
				);
				assert.ok(
					pairs.every(
						(p) => p.runner === runner && p.site === "site" && p.width === 3,
					),
				);
				assert.deepEqual(
					pairs.map((p) => p.pixels),
					runner === "presses" ? [0, 0] : [1, 1],
				);
				if (runner === "presses")
					assert.match(pairs[0].detail, /tone A.*tone B/);
				assert.match(
					writeReview(out),
					/^review: 2 pairs, \d+ groups, 0 omitted\b/,
				);
				t.diagnostic(
					result.stdout.trim().split("\n").at(-1) +
						" (planted exit " +
						result.status +
						")",
				);
			},
		);
	}
});

it("P106 captures every selected arrival and timed interaction and sweeps only the declared sample", (t) => {
	const dir = folder(t);
	for (const runner of ["motion", "presses"]) plant(dir, runner);
	const sweepPage = "site/sweep.html";
	const omittedPage = "site/omitted.html";
	const arrivals = [
		"cloudsoup",
		"cloudsunset",
		"cloudballoon",
		"cloudforest",
	].map((site) => ({
		page: state.page,
		state: "?" + site,
		plays: site,
	}));
	mkdirSync(join(dir, "src/site"), { recursive: true });
	writeFileSync(
		join(dir, "src/site/pages.json"),
		JSON.stringify({
			states: [...arrivals, { page: omittedPage, state: "", plays: "omitted" }],
			pages: { [state.page]: {}, [sweepPage]: {}, [omittedPage]: {} },
		}),
	);
	for (const root of ["design", "dist"]) {
		writeFileSync(join(dir, root, sweepPage), "<p>Sweep fixture</p>");
	}
	writeFileSync(
		join(dir, "tests/presses/site.sweep.json"),
		JSON.stringify([sweepPage]),
	);
	const interactions = ["verdict", "expiry", "extension", "report"].map(
		(name, i) => ({
			...scene,
			name,
			state: "?cloudballoon",
			at: [100 * (i + 1), 100 * (i + 1) + 50],
		}),
	);
	writeFileSync(
		join(dir, "tests/motion/site.json"),
		JSON.stringify(interactions),
	);
	const capture = (runner, ...flags) => {
		const out = reportFixture(t, "frames");
		const result = spawnSync(
			process.execPath,
			[
				join(dir, "tests", runner, "run.mjs"),
				"site",
				"--root=" + dir,
				"--design=" + join(dir, "design"),
				"--views=3",
				"--only=" + [state.page, sweepPage].join(","),
				"--out=" + out,
				...flags,
			],
			{ encoding: "utf8" },
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		return JSON.parse(readFileSync(join(out, "index.json"))).pairs.map(
			({ state, step, width }) => [state, step, width],
		);
	};
	assert.deepEqual(capture("motion", "--at=0,30"), [
		...arrivals.flatMap(({ page, state }) =>
			[0, 30].map((at) => [page + state, page + state + ", " + at + " ms", 3]),
		),
		...interactions.flatMap(({ page, state, name, at }) =>
			at.map((time) => [page + state, name + ", " + time + " ms", 3]),
		),
	]);
	assert.deepEqual(capture("presses", "--sound"), [
		[state.page + state.state, "play, step 1", 3],
		[sweepPage, "press 1 (button · Play · )", 3],
	]);
});
