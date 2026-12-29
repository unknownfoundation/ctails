// Exercise the address runner's ownership of loading, measuring and reporting each view without opening a browser.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Script } from "node:vm";
import { addressPage } from "../addresses/page.mjs";
import { measureVisibility } from "./measure.mjs";
import { visitRegisteredViews } from "./visit.mjs";
import { createLayoutReader } from "./layout.mjs";
import { createControlReader } from "./controls.mjs";
import { readVisibleContent } from "./content.mjs";

const CLOUDSOUP_INDEX_CASE_ANSWER_PATTERN =
	/cloudsoup cloudsoup\/index\.html\?case=answer 360x740 G1 #start .*#confirm/;

const RELOAD_REFUSED_PATTERN = /Reload refused/;

const EMULATION_SET_DEVICE_METRICS_OVERRIDE_VIEWPORT_REJECTED_PATTERN =
	/Emulation.setDeviceMetricsOverride: Viewport rejected/;

const CLOUDSOUP_INDEX_CASE_NEXT_PATTERN =
	/cloudsoup cloudsoup\/index\.html\?case=next 360x740 .*measurement unavailable/;

const X740_G1_START_ADDRESSES_PATTERN =
	/360x740 G1 #start .*\(on 3 addresses\)$/;

const X900_G1_START_ADDRESSES_PATTERN =
	/1440x900 G1 #start .*\(on 3 addresses\)$/;

const ASYNC_PATTERN = /^\(async\s*\(/;

const PRODUCT = "cloudsoup";

const PRODUCT_URL = "file:///dist/cloudsoup/";

const PAGE = `${PRODUCT}/index.html`;

const PHONE = { width: 360, height: 740, mobile: true };

const DESKTOP = { width: 1440, height: 900, mobile: false };

const STATE = "?case=answer";

const NEXT = "?case=next";

const START = { left: 20, top: 60, right: 100, bottom: 100 };

const TITLE = { left: 20, top: 10, right: 140, bottom: 50 };

const POINT = { x: 60, y: 80, hit: "#start", reaches: true };

const soundPage = ({ width, height }) => {
	const bounds = { left: 0, top: 0, right: width, bottom: height };
	const target = { box: START, bounds };
	return {
		viewport: { width, height, scrollWidth: width },
		presses: [
			{ selector: "#start", phase: "initial", box: START, points: [POINT] },
		],
		focus: [{ selector: "#start", box: START, points: [POINT] }],
		windows: [
			{
				selector: "#setup",
				targets: [
					{
						selector: "#heading",
						kind: "heading",
						initial: { box: TITLE, bounds },
						scrolled: null,
					},
					{
						selector: "#start",
						kind: "pinned action",
						initial: target,
						scrolled: null,
					},
				],
			},
		],
		elements: [
			{
				selector: "#heading",
				parent: "#setup",
				ownText: "Set up",
				text: "Set up",
				box: TITLE,
			},
			{
				selector: "#start",
				parent: "#setup",
				ownText: "Start",
				text: "Start",
				box: START,
			},
			{
				selector: "#help",
				parent: "#setup",
				text: "Guide",
				link: {
					href: "https://example.test/help",
					target: "_blank",
					rel: "noopener",
				},
			},
		],
		textClips: [],
		lists: [],
		rows: [],
	};
};

const address = (product, state) => {
	const productUrl = `file:///dist/${product}/`;
	return {
		product,
		address: `${product}/index.html${state}`,
		productUrl,
		url: `${productUrl}index.html${state}`,
	};
};

const visit = async ({ states, read, listAll, product = PRODUCT }) => {
	const attempts = [];
	const findings = [];
	const views = [];
	const observations = [];
	let currentUrl;
	const tab = {
		settle: () => Promise.resolve(),
		send: (method, params) => {
			if (method === "Emulation.setDeviceMetricsOverride") views.push(params);
			return Promise.resolve({});
		},
	};
	const page = {
		open: (url) => {
			currentUrl = url;
			return Promise.resolve();
		},
		until: (_reachedState, _message, ...[siteProduct, state]) => {
			attempts.push({ product: siteProduct, state, url: currentUrl });
			return Promise.resolve();
		},
		read: async (measure, view) =>
			measure.name === "balloonAddressFindings" ? [] : read(view, currentUrl),
		key: () => Promise.resolve(),
		clean: () => undefined,
	};
	const records = new Map([
		[product, { fieldNames: new Set(["page_address"]), readList: () => null }],
	]);
	const counts = await visitRegisteredViews({
		tab,
		page,
		addresses: states.map((state) => address(product, state)),
		records,
		report: (line) => findings.push(line),
		listAll,
		onObservation: (observation) => observations.push(observation),
	});
	return { counts, views, attempts, findings, observations };
};

it("loads the same sound registered page at both required views", async () => {
	const result = await visit({ states: [STATE], read: soundPage });
	assert.deepEqual(result.counts, {
		checked: 2,
		measured: 2,
		kinds: 0,
		findings: 0,
	});
	assert.deepEqual(
		result.views,
		[PHONE, DESKTOP].map((view) => ({ ...view, deviceScaleFactor: 1 })),
	);
	assert.deepEqual(
		result.attempts,
		[PHONE, DESKTOP].map(() => ({
			product: PRODUCT,
			state: PAGE + STATE,
			url: `${PRODUCT_URL}index.html${STATE}`,
		})),
	);
	assert.deepEqual(result.findings, []);
});

it("reports each completed view and omits a view whose measurement fails", async () => {
	const result = await visit({
		states: [STATE, NEXT],
		read(view, url) {
			if (url.endsWith(NEXT) && view.mobile)
				throw new Error("measurement unavailable");
			return soundPage(view);
		},
	});
	assert.deepEqual(result.observations, [
		{
			product: PRODUCT,
			address: PAGE + STATE,
			width: 360,
			height: 740,
			action: "registered view",
		},
		{
			product: PRODUCT,
			address: PAGE + STATE,
			width: 1440,
			height: 900,
			action: "registered view",
		},
		{
			product: PRODUCT,
			address: PAGE + NEXT,
			width: 1440,
			height: 900,
			action: "registered view",
		},
	]);
});

it("measures the four Balloon narrow visits at their registered addresses and widths", async () => {
	const product = "cloudballoon";
	const states = [
		"?screen=question&state=right",
		"?screen=question&state=wrong",
		"?screen=question&state=picked&example=longest-two-answers",
		"?screen=question&state=picked&example=longest-two-answers&area=storage",
		"?screen=question&state=time-up",
	];
	const result = await visit({ states, product, read: soundPage });
	const narrow = result.observations.filter(
		({ action }) => action === "Balloon narrow view",
	);

	assert.deepEqual(result.counts, {
		checked: 14,
		measured: 14,
		kinds: 0,
		findings: 0,
	});
	assert.deepEqual(narrow, [
		{
			product,
			address:
				"cloudballoon/index.html?screen=question&state=picked&example=longest-two-answers",
			width: 430,
			height: 300,
			action: "Balloon narrow view",
		},
		{
			product,
			address:
				"cloudballoon/index.html?screen=question&state=picked&example=longest-two-answers&area=storage",
			width: 430,
			height: 300,
			action: "Balloon narrow view",
		},
		{
			product,
			address: "cloudballoon/index.html?screen=question&state=right",
			width: 320,
			height: 568,
			action: "Balloon narrow view",
		},
		{
			product,
			address: "cloudballoon/index.html?screen=question&state=wrong",
			width: 320,
			height: 568,
			action: "Balloon narrow view",
		},
	]);
	assert.deepEqual(result.findings, []);
});

it("reports a blocked control at the affected width and continues past a measurement failure", async () => {
	const result = await visit({
		states: [STATE, NEXT],
		read(view, url) {
			if (url.endsWith(NEXT) && view.mobile)
				throw new Error("measurement unavailable");
			const page = soundPage(view);
			if (view.mobile)
				page.presses = [
					{
						...page.presses[0],
						points: [{ ...POINT, hit: "#confirm", reaches: false }],
					},
				];
			return page;
		},
	});
	assert.deepEqual(result.counts, {
		checked: 4,
		measured: 3,
		kinds: 1,
		findings: 1,
	});
	assert.equal(result.findings.length, 2);
	assert.match(result.findings[0], CLOUDSOUP_INDEX_CASE_ANSWER_PATTERN);
	assert.match(result.findings[1], CLOUDSOUP_INDEX_CASE_NEXT_PATTERN);
});

it("reports a fault on one shared element once with its count of addresses, and every finding when asked", async () => {
	const read = (view) => {
		const page = soundPage(view);
		page.presses = [
			{
				...page.presses[0],
				points: [{ ...POINT, hit: "#confirm", reaches: false }],
			},
		];
		return page;
	};
	const states = [STATE, NEXT, "?case=third"];
	const grouped = await visit({ states, read });
	assert.equal(grouped.findings.length, 2);
	assert.match(grouped.findings[0], X740_G1_START_ADDRESSES_PATTERN);
	assert.match(grouped.findings[1], X900_G1_START_ADDRESSES_PATTERN);
	assert.deepEqual(grouped.counts, {
		checked: 6,
		measured: 6,
		kinds: 2,
		findings: 6,
	});
	const listed = await visit({ states, read, listAll: true });
	assert.equal(listed.findings.length, 6);
	assert.ok(listed.findings.every((line) => !line.includes("addresses)")));
});

it("serializes the collector and its browser helpers in one asynchronous evaluation", async () => {
	const observed = soundPage(PHONE);
	const tab = {
		send: async (method, { expression, awaitPromise, returnByValue }) => {
			assert.equal(method, "Runtime.evaluate");
			assert.equal(awaitPromise, true);
			assert.equal(returnByValue, true);
			assert.equal(
				new Script(`false && (${expression})`).runInNewContext(),
				false,
			);
			for (const source of [
				createLayoutReader,
				createControlReader,
				readVisibleContent,
			]) {
				assert.ok(expression.includes(String(source)), source.name);
			}
			assert.match(expression, ASYNC_PATTERN);
			return { result: { value: observed } };
		},
	};
	assert.deepEqual(
		await measureVisibility({ page: addressPage(tab), view: PHONE }),
		observed,
	);
});

describe("Address play diagnostics", () => {
	it("prepares a fresh file visit without queueing a bulk clear that can erase a later save", async () => {
		const localStorage = { stale: "old" };
		let pendingClear = false;
		Object.defineProperties(localStorage, {
			clear: {
				value() {
					pendingClear = true;
				},
			},
			removeItem: {
				value(key) {
					delete this[key];
				},
			},
			setItem: {
				value(key, value) {
					this[key] = value;
				},
			},
		});
		const page = addressPage({
			clearErrors: () => undefined,
			errors: () => [],
			async send(method, options) {
				switch (method) {
					case "Page.navigate":
						return { loaderId: "file-loader" };
					case "Runtime.evaluate":
						return { result: { value: true } };
					case "Page.addScriptToEvaluateOnNewDocument":
						new Script(options.source).runInNewContext({ localStorage });
						return { identifier: "visit-fixture" };
					case "Page.removeScriptToEvaluateOnNewDocument":
						return {};
					default:
						throw new Error(`Unexpected browser request ${method}`);
				}
			},
		});
		await page.open("file:///forest.html", { current: "fixture" });
		assert.deepEqual(localStorage, { current: "fixture" });
		assert.equal(pendingClear, false);
	});

	it("Forest restore reloads the current document and waits for its successor", async () => {
		const commands = [];
		const replies = [
			{ result: { value: { url: "file:///forest/index.html", started: 1 } } },
			{},
			{ message: "Execution context was destroyed" },
			{ result: { value: false } },
			{ result: { value: true } },
		];
		const page = addressPage({
			errors: () => [],
			send(method, options) {
				commands.push([method, options]);
				return Promise.resolve(replies.shift());
			},
		});
		await page.reload();
		assert.deepEqual(
			commands.map(([method]) => method),
			[
				"Runtime.evaluate",
				"Page.reload",
				"Runtime.evaluate",
				"Runtime.evaluate",
				"Runtime.evaluate",
			],
		);
		const ready = commands.at(-1)[1].expression;
		const current = {
			location: { href: "file:///forest/index.html" },
			document: { readyState: "complete" },
		};
		assert.equal(
			new Script(ready).runInNewContext({
				...current,
				performance: { timeOrigin: 1 },
			}),
			false,
		);
		assert.equal(
			new Script(ready).runInNewContext({
				...current,
				performance: { timeOrigin: 2 },
			}),
			true,
		);
		assert.equal(page.address, current.location.href);
	});

	it("Forest restore reports a rejected browser reload", async () => {
		const commands = [];
		const page = addressPage({
			send(method) {
				commands.push(method);
				if (method === "Page.reload")
					return Promise.resolve({ message: "Reload refused" });
				return Promise.resolve({
					result: { value: { url: "file:///forest/index.html", started: 1 } },
				});
			},
		});
		await assert.rejects(page.reload(), new RegExp(RELOAD_REFUSED_PATTERN));
		assert.deepEqual(commands, ["Runtime.evaluate", "Page.reload"]);
	});

	it("keeps the last observed viewport when case cleanup switches back to the phone", async () => {
		const page = addressPage({
			send: async () => ({ result: { value: true } }),
			errors: () => [],
		});
		await page.setViewport(PHONE);
		await page.setViewport(DESKTOP);
		await page.read(() => true);
		await page.setViewport(PHONE);
		assert.deepEqual(page.observedViewport, DESKTOP);
	});

	it("preserves the browser error when a case cannot set its viewport", async () => {
		const page = addressPage({
			send: async () => ({ message: "Viewport rejected" }),
		});
		await assert.rejects(
			page.setViewport(DESKTOP),
			new RegExp(
				EMULATION_SET_DEVICE_METRICS_OVERRIDE_VIEWPORT_REJECTED_PATTERN,
			),
		);
		assert.equal(page.observedViewport, undefined);
	});
});
