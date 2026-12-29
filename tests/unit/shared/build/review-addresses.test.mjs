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
	runInNewContext(buildReviewOpening(environment, ["panel"]), page);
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
	const early = buildReviewOpening(environment, ["panel"]);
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
		buildReviewOpening({ SITE_STATE_ADDRESSES_ENABLED: "1" }, ["panel"]),
		{
			location: { search: "?sound=off" },
			URLSearchParams,
			document: { documentElement: root },
		},
	);
	assert.equal(root.style.opacity, "");
	assert.equal(buildReviewOpening({}, ["panel"]), "");
	assert.equal(buildReviewStart({}, "start()"), "start()");
});
