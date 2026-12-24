// A still frame seeks its animations to rest, and the browser driver replays a clock, a draw and a pointer.
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { runInNewContext } from "node:vm";
import { browser } from "../../../../shared/browser-preview/chrome-devtools-session.mjs";
import {
	BROWSER_SAMPLE,
	writeProfileComparisonSample,
} from "../../../../shared/testing/fixtures/profile-comparison-sample.mjs";

import {
	work,
	SAMPLE_MEDIA,
	put,
} from "../../../../shared/testing/fixtures/frame-profile-fixture.mjs";
import { DevToolsSocketDouble } from "../../../../shared/testing/fixtures/devtools-socket-double.mjs";

const FOREST_WRONG_COLOR_SCHEME_PATTERN =
	/cloudforest does not declare the light color scheme/;

const root = fileURLToPath(new URL("../../../../../", import.meta.url));

after(() => rmSync(work, { recursive: true, force: true }));

writeProfileComparisonSample(work, put, SAMPLE_MEDIA);

const startBrowserDouble = async (
	evaluate = () => true,
	respond = () => undefined,
) => {
	const executable = join(work, "debug-target");
	const endpoint = "ws://127.0.0.1:9366/devtools/browser/fixture";

	writeFileSync(
		executable,
		"#!" +
			process.execPath +
			"\nconsole.error(" +
			JSON.stringify(`DevTools listening on ${endpoint}`) +
			");setInterval(()=>{},1000);",
		{ mode: BROWSER_SAMPLE.debugTarget.mode },
	);

	const requests = [];
	const url = "file:///dist/cloudforest/index.html";
	class Socket extends DevToolsSocketDouble {
		send(message) {
			const request = JSON.parse(message);

			requests.push(request);

			const reply = respond(request);

			if (reply?.error) {
				this.writeProtocolMessage({ id: request.id, error: reply.error });

				return;
			}

			const buildMethodReply = () => {
				if (request.method === "Runtime.evaluate") {
					return {
						result: {
							value:
								request.params.expression === "location.href"
									? url
									: evaluate(request.params.expression),
						},
					};
				}
				if (request.method === "Page.captureScreenshot") {
					return { data: Buffer.from("frame").toString("base64") };
				}
				return {};
			};
			const response = reply ?? buildMethodReply();

			this.writeProtocolMessage({ id: request.id, result: response });
		}
	}
	let socket;
	const browserPage = await browser(BROWSER_SAMPLE.debugTarget.port, {
		steady: true,
		fixedClock: true,
		env: Object.fromEntries([["CHROME", executable]]),
		socketFor: () => {
			socket = new Socket();

			return socket;
		},
		readTargets: async () => ({
			endpoint,
			targets: [
				{
					type: "page",
					webSocketDebuggerUrl: "ws://127.0.0.1:9366/devtools/page/fixture",
				},
			],
		}),
	});

	return { page: browserPage, requests, url, socket };
};

test("a still frame seeks the SVG reference and document loops to zero before the screenshot", async () => {
	const { clip, driftCount, animationTimes } = BROWSER_SAMPLE;
	const { running, driftDuration, crop: cropTime } = animationTimes;
	const buildAnimation = (iterations) => {
		const readTiming = () => ({ iterations });

		return {
			effect: { getTiming: readTiming },
			currentTime: running,
			pause() {
				this.paused = true;
			},
		};
	};
	const visible = buildAnimation(Infinity);
	const finite = buildAnimation(1);
	const listDocumentAnimations = () => [visible, finite];
	const drift = Array.from(
		{ length: driftCount },
		(_, index) => `drift-${index + 1}`,
	);
	const animations = [...drift, "visible-loop"];
	const chrome = new Map(
		[...animations, "canceled-loop", "finite"].map((id) => [
			id,
			{ paused: false, currentTime: running },
		]),
	);
	const {
		page: browserPage,
		requests,
		socket,
	} = await startBrowserDouble(
		(expression) => {
			if (!expression.startsWith("document.getAnimations().forEach"))
				return true;

			return runInNewContext(expression, {
				document: { getAnimations: listDocumentAnimations },
			});
		},
		({ method, params }) => {
			if (method === "Animation.setPaused")
				for (const id of params.animations)
					chrome.get(id).paused = params.paused;
			if (method === "Animation.seekAnimations")
				for (const id of params.animations)
					chrome.get(id).currentTime = params.currentTime;
			if (method === "Page.captureScreenshot")
				return {
					data: Buffer.from(JSON.stringify([...chrome])).toString("base64"),
				};
		},
	);

	try {
		for (const [id, source] of [
			...drift.map((driftId) => [driftId, { duration: driftDuration }]),
			["visible-loop", {}],
			["canceled-loop", {}],
			["finite", { iterations: 1 }],
		]) {
			socket.writeProtocolMessage({
				method: "Animation.animationStarted",
				params: {
					animation: {
						id,
						name: drift.includes(id) ? "drift" : id,
						source,
						type: "CSSAnimation",
					},
				},
			});
		}
		socket.writeProtocolMessage({
			method: "Animation.animationCanceled",
			params: { id: "canceled-loop" },
		});

		for (const [currentTime, crop] of [
			[0, undefined],
			[cropTime, { clip, captureBeyondViewport: true }],
		]) {
			for (const id of drift) chrome.set(id, { paused: false, currentTime });
			const before = requests.length;

			const screenshot = await browserPage.captureFrame(crop);

			const captureRequests = requests.slice(before);
			assert.deepEqual(
				captureRequests
					.filter(
						({ method }) =>
							method.startsWith("Animation.") ||
							method === "Page.captureScreenshot",
					)
					.map(({ method, params }) => [method, params]),
				[
					["Animation.setPaused", { animations, paused: true }],
					["Animation.seekAnimations", { animations, currentTime: 0 }],
					["Page.captureScreenshot", { ...crop, format: "png" }],
				],
				"the hold owns the only DevTools pause and seek before the screenshot",
			);
			const pauseIndex = captureRequests.findIndex(
				({ method }) => method === "Animation.setPaused",
			);
			const seek = captureRequests.findIndex(
				({ method }) => method === "Animation.seekAnimations",
			);
			const paint = captureRequests.findLastIndex(
				({ method, params }) =>
					method === "Runtime.evaluate" &&
					params.awaitPromise &&
					params.expression.includes("requestAnimationFrame"),
			);
			assert.ok(
				pauseIndex < paint && paint < seek,
				"Chrome settles the pause before the final seek",
			);

			assert.deepEqual(JSON.parse(screenshot.toString()), [
				...animations.map((id) => [id, { paused: true, currentTime: 0 }]),
				["canceled-loop", { paused: false, currentTime: running }],
				["finite", { paused: false, currentTime: running }],
			]);
			assert.deepEqual([visible.paused, visible.currentTime], [true, 0]);
			assert.deepEqual(
				[finite.paused, finite.currentTime],
				[undefined, running],
			);
		}
	} finally {
		await browserPage.close();
	}
});

test("a still frame holds surviving and replacement loops when Chrome loses an animation ID", async () => {
	const { runningPhase, missingAnimation } = BROWSER_SAMPLE;
	const loops = new Map([
		["ends-before-pause", { paused: false, phase: runningPhase }],
		["survivor", { paused: false, phase: runningPhase }],
		["ends-before-seek", { paused: false, phase: runningPhase }],
	]);
	const { page: browserPage, socket } = await startBrowserDouble(
		undefined,
		({ method, params }) => {
			if (method === "Page.captureScreenshot")
				return {
					data: Buffer.from(JSON.stringify([...loops])).toString("base64"),
				};
			if (
				method === "Animation.setPaused" &&
				loops.delete("ends-before-pause")
			) {
				loops.set("replacement", {
					paused: false,
					phase: runningPhase,
				});
				startLoop("replacement");
			}
			if (method === "Animation.seekAnimations")
				loops.delete("ends-before-seek");
			if (!["Animation.setPaused", "Animation.seekAnimations"].includes(method))
				return;
			if (params.animations.some((id) => !loops.has(id)))
				return missingAnimation;
			for (const id of params.animations) {
				const loop = loops.get(id);

				if (method === "Animation.setPaused") loop.paused = params.paused;
				else loop.phase = params.currentTime;
			}
		},
	);

	const startLoop = (id) => {
		socket.writeProtocolMessage({
			method: "Animation.animationStarted",
			params: { animation: { id, source: {}, type: "CSSAnimation" } },
		});
	};

	try {
		for (const id of loops.keys()) startLoop(id);

		const screenshot = await browserPage.captureFrame();

		assert.deepEqual(JSON.parse(screenshot.toString()), [
			["survivor", { paused: true, phase: 0 }],
			["replacement", { paused: true, phase: 0 }],
		]);
	} finally {
		await browserPage.close();
	}
});

test("the browser driver installs a replayable clock and draw and applies the pointer and declared scheme before navigation", async () => {
	const { view, mediaBeforeNavigation, firstSeededDraw } = BROWSER_SAMPLE;
	const { page: browserPage, requests, url } = await startBrowserDouble();

	try {
		const before = requests.length;
		await assert.rejects(
			browserPage.load(url, { ...view, scheme: "light" }),
			FOREST_WRONG_COLOR_SCHEME_PATTERN,
		);
		assert.equal(
			requests.length,
			before,
			"the refused load never reaches Chrome",
		);
		await browserPage.send("Emulation.setEmulatedMedia", {
			features: [{ name: "forced-colors", value: "active" }],
		});
		assert.equal(await browserPage.load(url, view), true);
		const forestNavigation = requests.findIndex(
			(row) => row.method === "Page.navigate" && row.params.url === url,
		);
		assert.deepEqual(requests[forestNavigation - 1].params.features, [
			{ name: "forced-colors", value: "active" },
			{ name: "prefers-color-scheme", value: "dark" },
		]);
		await browserPage.send("Page.navigate", {
			url: "file:///dist/cloudsoup/index.html",
		});
		assert.deepEqual(requests.at(mediaBeforeNavigation).params.features, [
			{ name: "forced-colors", value: "active" },
			{ name: "prefers-color-scheme", value: "light" },
		]);
		const touch = requests.findIndex(
			(row) =>
				row.method === "Emulation.setTouchEmulationEnabled" &&
				row.params.enabled === true,
		);
		assert.ok(touch >= 0 && touch < forestNavigation);
		const source = requests.find(
			(row) => row.method === "Page.addScriptToEvaluateOnNewDocument",
		).params.source;
		const stamp = `${
			JSON.parse(
				readFileSync(join(root, "data/cloudsunset/register/index.json")),
			).checkedOn
		}T12:00:00Z`;
		const observed = runInNewContext(
			"const window=globalThis;" +
				source +
				";[Date.now(),new Date().toISOString(),Math.random()]",
			{ crypto: { getRandomValues: (array) => array } },
		);
		assert.deepEqual(Array.from(observed), [
			Date.parse(stamp),
			new Date(stamp).toISOString(),
			firstSeededDraw,
		]);
	} finally {
		await browserPage.close();
	}
});
