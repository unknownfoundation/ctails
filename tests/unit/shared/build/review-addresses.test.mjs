import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import {
	buildReviewOpening,
	buildReviewStart,
	buildReviewEnvironment,
	buildReviewQuerySource,
} from "../../../../src/shared/build/review-addresses.mjs";

it("preserves ordinary build settings and removes inherited review mode from a public build", () => {
	const environment = { LANG: "en", SITE_STATE_ADDRESSES_ENABLED: "1" };

	assert.deepEqual(
		buildReviewEnvironment(environment, { reviewAddresses: false }),
		{ LANG: "en" },
	);
	assert.deepEqual(environment, {
		LANG: "en",
		SITE_STATE_ADDRESSES_ENABLED: "1",
	});
});

it("adds the review marker only when the build opts in", () => {
	assert.deepEqual(
		buildReviewEnvironment({ LANG: "en" }, { reviewAddresses: true }),
		{
			LANG: "en",
			SITE_STATE_ADDRESSES_ENABLED: "1",
		},
	);
});

it("gives only the enabled review build access to the page query", () => {
	assert.equal(
		buildReviewQuerySource({ SITE_STATE_ADDRESSES_ENABLED: "1" }),
		"new URLSearchParams(location.search)",
	);
	assert.equal(
		buildReviewQuerySource({ SITE_STATE_ADDRESSES_ENABLED: "true" }),
		"new URLSearchParams()",
	);
	assert.equal(buildReviewQuerySource({}), "new URLSearchParams()");
});

it("the starting control can take focus before paint and keeps it through release", async () => {
	const environment = { SITE_STATE_ADDRESSES_ENABLED: "1" };
	const root = { hidden: false, style: { opacity: "" } };
	const document = { documentElement: root, activeElement: null };
	const control = {
		focus() {
			if (
				!root.hidden &&
				root.style.display !== "none" &&
				root.style.visibility !== "hidden"
			)
				document.activeElement = control;
		},
	};
	const page = {
		window: {},
		document,
		URLSearchParams,
		location: { search: "?panel=details" },
		setTimeout: () => 1,
		clearTimeout: () => undefined,
		start() {
			assert.equal(root.hidden, false);
			assert.notEqual(root.style.display, "none");
			assert.equal(root.style.opacity, "0");
			control.focus();
			assert.equal(document.activeElement, control);
		},
	};
	runInNewContext(
		buildReviewOpening(environment, [
			{ name: "panel", values: "An open panel", hidesPage: true },
			{ name: "sound", values: { off: "Mute" } },
		]),
		page,
	);
	await runInNewContext(buildReviewStart(environment, "start()"), page);
	assert.equal(document.activeElement, control);
	assert.equal(root.style.opacity, "");
	assert.deepEqual(page.window, {});
});

it("a prepared page shows its fault if start rejects and comes back even if startup never answers", async () => {
	const environment = { SITE_STATE_ADDRESSES_ENABLED: "1" };
	const root = { hidden: false, style: { opacity: "" } };
	let expire;
	const page = {
		window: {},
		document: { documentElement: root },
		location: { search: "?panel=details" },
		URLSearchParams,
		setTimeout(callback) {
			expire = callback;
		},
		clearTimeout() {
			expire = null;
		},
		start: async () => {
			throw new Error("Cannot open panel");
		},
	};
	const early = buildReviewOpening(environment, [
		{ name: "panel", values: "An open panel", hidesPage: true },
		{ name: "sound", values: { off: "Mute" } },
	]);
	runInNewContext(early, page);
	assert.equal(root.style.opacity, "0");
	await assert.rejects(
		runInNewContext(buildReviewStart(environment, "start()"), page),
		{ message: "Cannot open panel" },
	);
	assert.equal(root.style.opacity, "");
	assert.equal(expire, null);
	assert.deepEqual(page.window, {});
	runInNewContext(early, page);
	assert.equal(root.style.opacity, "0");
	expire();
	assert.equal(root.style.opacity, "");
	assert.deepEqual(page.window, {});
});

it("leaves an ordinary address visible and adds no startup work in a public build", () => {
	const root = { hidden: false, style: { opacity: "" } };
	runInNewContext(
		buildReviewOpening({ SITE_STATE_ADDRESSES_ENABLED: "1" }, [
			{ name: "panel", values: "An open panel", hidesPage: true },
			{ name: "sound", values: { off: "Mute" } },
		]),
		{
			location: { search: "?sound=off" },
			URLSearchParams,
			document: { documentElement: root },
		},
	);
	assert.equal(root.style.opacity, "");
	assert.equal(
		buildReviewOpening({}, [
			{ name: "panel", values: "An open panel", hidesPage: true },
			{ name: "sound", values: { off: "Mute" } },
		]),
		"",
	);
	assert.equal(buildReviewStart({}, "start()"), "start()");
});

it("identifies an unknown key or value on the page only in review builds", () => {
	const parameters = [{ name: "screen", values: { home: "Home" } }];
	const opening = buildReviewOpening(
		{ SITE_STATE_ADDRESSES_ENABLED: "1" },
		parameters,
	);
	for (const [search, part] of [
		["?unlisted=home", "unlisted"],
		["?screen=unlisted", "screen=unlisted"],
	]) {
		const shown = [];
		const page = {
			location: { search },
			URLSearchParams,
			window: {},
			document: {
				documentElement: { style: {} },
				createElement: () => ({
					style: {},
					setAttribute(name, value) {
						this[name] = value;
					},
				}),
				body: { prepend: (node) => shown.push(node.textContent) },
			},
		};
		runInNewContext(opening, page);
		assert.equal(shown.length, 1);
		assert.ok(shown[0].includes(part));
		assert.equal(buildReviewOpening({}, parameters), "");
	}
});

it("applies the site's value rules to each review query before opening", async () => {
	for (const [site, problems, allowed] of [
		[
			"cloudballoon",
			[
				"screen=question&screen=home",
				"question-number=",
				"question-number=1.5",
				"question-number=0",
				"quiz-length=-8",
				"questions-available=-1",
			],
			["question-number=1", "quiz-length=12"],
		],
		[
			"cloudforest",
			["seed=4294967296", "seed=1.2", "shuffle-time=", "shuffle-time=-1"],
			["seed=4294967295", "shuffle-time=0"],
		],
		[
			"cloudsunset",
			[
				"day=2026-02-31",
				"day=2026-13",
				"day-moves-to=feb",
				"day-moves-to=2026-02-01",
			],
			["day=2024-02-29", "day=2026-02", "day-moves-to=2026-02", "search="],
		],
	]) {
		const { default: parameters } = await import(
			`../../../../src/${site}/parameters.mjs`
		);
		const source = buildReviewOpening(
			{ SITE_STATE_ADDRESSES_ENABLED: "1" },
			parameters,
		);
		for (const query of [...problems, ...allowed]) {
			const alerts = [];
			runInNewContext(source, {
				location: { search: `?${query}` },
				URLSearchParams,
				window: {},
				setTimeout: () => 0,
				document: {
					documentElement: { style: {} },
					createElement: () => ({ style: {}, setAttribute: () => undefined }),
					body: { prepend: (node) => alerts.push(node.textContent) },
				},
			});
			assert.equal(alerts.length, Number(problems.includes(query)), query);
			if (alerts.length)
				assert.ok(alerts[0].includes(query.split("=")[0]), alerts);
		}
	}
});
