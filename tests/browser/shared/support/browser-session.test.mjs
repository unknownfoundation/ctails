import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { steadySource } from "./steady-source.mjs";
import {
	browser,
	withPlaywrightBrowser,
	standaloneMedia,
} from "./browser-session.mjs";

const CURRENT_PATTERN = /^current /;

test("the steady browser supplies reproducible table seeds on each fresh document", async () => {
	const initializers = [];
	const commands = [];
	let settings;
	const page = { on: () => undefined };
	const session = {
		on: () => undefined,
		send(method, parameters) {
			commands.push([method, parameters]);
			if (method === "Page.captureScreenshot")
				return Promise.resolve({ data: "YQ==" });
			return Promise.resolve({});
		},
	};
	const context = {
		addInitScript(source) {
			initializers.push(source);
			return Promise.resolve();
		},
		newPage() {
			return Promise.resolve(page);
		},
		newCDPSession() {
			return Promise.resolve(session);
		},
		close: () => Promise.resolve(),
	};
	const driver = {
		newContext(options) {
			settings = options;
			return Promise.resolve(context);
		},
	};
	await withPlaywrightBrowser({
		browserDriver: driver,
		settings: {},
		use: async () => {
			const tab = await browser(9350, {
				steady: true,
				fixedClock: true,
				timezoneId: "America/Los_Angeles",
				hideScrollbars: false,
			});
			const clip = { x: 25, y: 920, width: 40, height: 1, scale: 1 };
			assert.deepEqual(
				await tab.captureFrame({ holdLoops: false, clip }),
				Buffer.from("a"),
			);
			assert.deepEqual(commands.at(-1), [
				"Page.captureScreenshot",
				{ format: "png", clip },
			]);
			await tab.send("Emulation.setTimezoneOverride", {
				timezoneId: "America/Los_Angeles",
			});
			assert.equal(
				commands.some(([method]) => method === "Emulation.setTimezoneOverride"),
				false,
			);
			await tab.close();
		},
	});

	const read = (uncontrolledSeed) => {
		const uuid = () => "test-table-id";
		const sandbox = {
			crypto: {
				getRandomValues: (array) => array.fill(uncontrolledSeed),
				randomUUID: uuid,
			},
		};
		sandbox.window = sandbox;
		for (const source of initializers) runInNewContext(source, sandbox);
		const observed = runInNewContext(
			`({
			time: Date.now(),
			random: [Math.random(), Math.random()],
			tableSeeds: [crypto.getRandomValues(new Uint32Array(1))[0], crypto.getRandomValues(new Uint32Array(1))[0]]
		})`,
			sandbox,
		);
		assert.equal(sandbox.crypto.randomUUID, uuid);
		assert.notEqual(observed.tableSeeds[0], observed.tableSeeds[1]);
		return JSON.stringify(observed);
	};
	assert.equal(read(11), read(99));
	assert.equal(settings.timezoneId, "America/Los_Angeles");
	assert.ok(settings.permissions.includes("screen-wake-lock"));
	assert.ok(commands.some(([method]) => method === "Page.enable"));
	assert.ok(commands.some(([method]) => method === "Runtime.enable"));
});

test("a disappearing animation does not prevent holding the remaining motion", async () => {
	const handlers = new Map();
	const calls = [];
	const stale = "old";
	const session = {
		on(name, listener) {
			handlers.set(name, listener);
		},
		send(method, parameters) {
			calls.push([method, parameters]);
			if (parameters?.animations?.includes(stale))
				return Promise.reject(
					new Error("Could not find animation with given id"),
				);
			return Promise.resolve({});
		},
	};
	const page = {
		on: () => undefined,
		evaluate: () => Promise.resolve(),
	};
	const context = {
		newPage() {
			return Promise.resolve(page);
		},
		newCDPSession() {
			return Promise.resolve(session);
		},
		close: () => Promise.resolve(),
	};
	const driver = {
		newContext() {
			return Promise.resolve(context);
		},
	};
	await withPlaywrightBrowser({
		browserDriver: driver,
		settings: {},
		use: async () => {
			const tab = await browser(9350, { hideScrollbars: false });
			for (const id of [stale, "current"])
				handlers.get("Animation.animationStarted")({
					animation: {
						id,
						name: id,
						type: "CSSAnimation",
						source: { iterations: 1 },
					},
				});
			assert.equal(await tab.hold(200), 1);
			assert.deepEqual(calls.at(-1), [
				"Animation.seekAnimations",
				{ currentTime: 200, animations: ["current"] },
			]);
			assert.equal(tab.animations().length, 2);
			assert.equal(tab.animations({ activeOnly: true }).length, 1);
			assert.match(tab.animations({ activeOnly: true })[0], CURRENT_PATTERN);
			await tab.close();
		},
	});
});

test("navigation fixtures install and remove the Playwright page's initialization script", async () => {
	const installed = [];
	const removed = [];
	const page = {
		on: () => undefined,
		async addInitScript({ content }) {
			installed.push(content);
			return {
				dispose() {
					removed.push(content);
					return Promise.resolve();
				},
			};
		},
	};
	const context = {
		newPage() {
			return Promise.resolve(page);
		},
		newCDPSession() {
			return Promise.resolve({
				on: () => undefined,
				async send(method) {
					return method === "Page.addScriptToEvaluateOnNewDocument"
						? { identifier: "raw" }
						: {};
				},
			});
		},
		close: () => Promise.resolve(),
	};
	await withPlaywrightBrowser({
		browserDriver: {
			newContext() {
				return Promise.resolve(context);
			},
		},
		settings: {},
		use: async () => {
			const tab = await browser(9350, { hideScrollbars: false });
			const source = "window.seededFixture = true;";
			const reply = await tab.send("Page.addScriptToEvaluateOnNewDocument", {
				source,
			});
			assert.ok(reply.identifier);
			assert.deepEqual(installed, [source]);
			assert.deepEqual(
				await tab.send("Page.removeScriptToEvaluateOnNewDocument", reply),
				{},
			);
			assert.deepEqual(removed, [source]);
			await tab.close();
		},
	});
});

test("keeps the declared color scheme beside the requested media features", async () => {
	const applied = [];
	const media = standaloneMedia(async (method, options) => {
		assert.equal(method, "Emulation.setEmulatedMedia");
		applied.push(options.features);
		return {};
	});
	await media.send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "reduce" }],
	});
	await media.select("file:///preview/cloudforest/index.html", "dark");
	assert.deepEqual(applied.at(-1), [
		{ name: "prefers-reduced-motion", value: "reduce" },
		{ name: "prefers-color-scheme", value: "dark" },
	]);
	await assert.rejects(
		media.select("file:///preview/cloudforest/index.html", "light"),
		{
			message: "cloudforest does not declare the light color scheme",
		},
	);
	assert.equal(applied.length, 2);
});

test("pins the clock and repeats both sources of entropy when a page opens", () => {
	const sample = () =>
		runInNewContext(
			steadySource(true) +
				`
		JSON.stringify({
			random: Math.random(),
			bytes: [...crypto.getRandomValues(new Uint8Array(4))],
			date: new window.Date().getTime(),
			now: window.Date.now(),
		});`,
			{ window: {}, crypto: { getRandomValues: (array) => array } },
		);
	const first = JSON.parse(sample());
	assert.equal(first.random, 0.35861058719456196);
	assert.equal(first.date, first.now);
	assert.equal(first.bytes.length, 4);
	assert.deepEqual(JSON.parse(sample()), first);
});
