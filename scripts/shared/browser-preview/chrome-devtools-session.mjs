// One headless Chrome, driven over its debugging socket, for the tests that look at a page: load a page at a view,
// press an element as a pointer does, take the viewport's frame, count the script errors. It plays no sound aloud. A
// browser that dies or hangs ends the run with a message, never leaves it waiting.
//
//   const page = await browser(port, { settled: true, steady: true });
//   await page.load(url, { width, height, wait }); const png = await page.captureFrame(); await page.close();
import { REPOSITORY_SCRATCH } from "../config/repository-scratch.mjs";
import { BROWSER_SESSION } from "./settings.mjs";
import { spawn } from "node:child_process";
import {
	accessSync,
	constants,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
} from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { once } from "node:events";
import { listProductsInBarOrder } from "../../../src/shared/build/places.mjs";
import { resolveScratchParent } from "../repository/repository-scratch.mjs";
import {
	buildSourceFileReader,
	ROOT,
} from "../../../src/shared/build/source-files.mjs";
import {
	SCORE,
	relativeScore,
} from "../../../tests/browser/shared/support/score.mjs";
import { animationIds } from "../../../tests/browser/shared/support/animation-ids.mjs";

const { startupStderrBytes: STARTUP_STDERR_BYTES, pauseBytes: PAUSE_BYTES } =
	BROWSER_SESSION;
const COMMAND_WITH_FOLDER = /[/\\]/;
const DEVTOOLS_LISTENING = /DevTools listening on (ws:\/\/[^\s]+)\s/;
const BROWSER_COMMANDS = [
	"google-chrome",
	"google-chrome-stable",
	"chromium",
	"chromium-browser",
	"chrome",
	"chrome.exe",
];
// the views the tests take, by name: a width and the height of one viewport
const VIEWS = {
	360: [360, 740],
	768: [768, 1024],
	1024: [1024, 768],
	1280: [1280, 800],
	"1280x720": [1280, 720],
	1440: [1440, 900],
};
const MILLISECONDS_PER_SECOND = 1000;
const SOCKET_WAIT = 10_000; // ms for the browser to open its socket
const ANSWER_WAIT = 60_000; // ms for one answer of the browser
const TRIES = 40,
	TRY_GAP = 250; // the browser's port asked this many times, this far apart, before the run gives up
const BLANK_WAIT = 80; // ms on a blank page between two loads, so nothing of the last one carries over
const FONTS_SETTLE = 120; // ms after the faces are in
const HOLD_SETTLE = 150; // ms for the browser's word of the animations already started to come in
export const PHONE_BELOW = 500; // a view narrower than this is a phone: touch, a mobile viewport
const QUIT_WAIT = 400; // ms for the browser to end before its profile is taken away
const END_STEP = 20; // ms between two looks at whether the browser has ended
const REMOVE_TRIES = 3; // tries to take a profile away while the system still holds a file of it
const STOPPED = 130; // the exit of a run stopped from outside (128 and the signal's number, as a shell gives it)
const STOP_SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"];
const KEY_CODES = new Map([
	["Escape", 27],
	["Enter", 13],
	["Tab", 9],
	[" ", 32],
]); // the keys a scene names, as the browser numbers them
// Math.random replaced by one seeded sequence on every page, so a page that draws at random draws the same in both
// roots; the seed is any fixed number. The clock starts at one fixed moment on every load and runs on from it, so a
// page that times something by the clock (a game's timer, the family's sounds) does the same on every run; the moment
// is noon (UTC) of the day Cloud Sunset's register was checked, read from its converted index, and the
// browser's zone is UTC, so no machine's zone moves a day
const CLOCK_NOON = "T12:00:00Z",
	CLOCK_ZONE = "UTC";
const sources = buildSourceFileReader(ROOT);
const clockRecord = sources.resolvePhysicalFile(
	"data/cloudsunset/register/index.json",
);
const CLOCK_FROM = JSON.parse(readFileSync(clockRecord)).checkedOn + CLOCK_NOON;
const RANDOM_SEED = 20261121,
	RANDOM_MULTIPLIER = 1103515245,
	RANDOM_INCREMENT = 12345,
	RANDOM_MODULUS = 2147483648;
// Chrome's hide-scrollbars flag hides the paint but still reserves a classic stable gutter.
// Keep the ordinary frame tests in their no-scrollbar layout; visible-scrollbar tests get the page unchanged.
const NO_SCROLLBAR_ROOM = `(() => {
  const hide = () => document.documentElement.style.setProperty('scrollbar-width', 'none');
  if (document.documentElement) hide();
  else {
    const observer = new MutationObserver(() => {
      if (!document.documentElement) return;
      hide();
      observer.disconnect();
    });
    observer.observe(document, {childList:true});
  }
})();`;
const COLOR_SCHEME = "prefers-color-scheme";
export const steadySource = (fixedClock) => `(() => {
	let seed = ${RANDOM_SEED};
	Math.random = () => {
		seed = (seed * ${RANDOM_MULTIPLIER} + ${RANDOM_INCREMENT}) % ${RANDOM_MODULUS};
		return seed / ${RANDOM_MODULUS};
	};
	// Forest's fresh deals read their input from crypto. Keep that input reproducible across captures.
	let entropySeed = ${RANDOM_SEED};
	const nativeValues = crypto.getRandomValues.bind(crypto);
	crypto.getRandomValues = (array) => {
		nativeValues(array);
		const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
		for (let index = 0; index < bytes.length; index++) {
			entropySeed = (entropySeed * ${RANDOM_MULTIPLIER} + ${RANDOM_INCREMENT}) % ${RANDOM_MODULUS};
			bytes[index] = Math.floor(entropySeed / ${RANDOM_MODULUS} * 256);
		}
		return array;
	};
	const RealDate = Date, start = RealDate.now(), from = ${JSON.stringify(Date.parse(CLOCK_FROM))};
	const now = () => from ${fixedClock ? "" : "+ (RealDate.now() - start)"};
	class SteadyDate extends RealDate {
		constructor(...args) { super(...(args.length ? args : [now()])); }
		static now() { return now(); }
	}
	window.Date = SteadyDate;
})();`;

const productSchemes = new Map();

export const readProductScheme = (product) => {
	if (!productSchemes.has(product)) {
		const stylesheet = product === "cloudsoup" ? "layout.css" : "page.css";
		const css = sources.readFile(`src/${product}/styles/${stylesheet}`, "utf8");
		const declared = [...css.matchAll(/\bcolor-scheme:\s*(light|dark)\s*;/g)];
		if (declared.length !== 1)
			throw Error(`${product} must declare one browser color scheme`);
		productSchemes.set(product, declared[0][1]);
	}

	return productSchemes.get(product);
};

const resolveAddressScheme = (url, requested) => {
	const product = new URL(url).pathname
		.split("/")
		.findLast((segment) => listProductsInBarOrder().includes(segment));
	const declared = product ? readProductScheme(product) : "light";

	if (requested !== undefined && requested !== declared)
		throw Error(
			`${product ?? url} does not declare the ${requested} color scheme`,
		);
	return declared;
};

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// waits, without the event loop (a process's exit runs none), until the process has ended or QUIT_WAIT has passed, so
// a profile is not taken away while its browser still writes into it
const waitForEnd = (pid) => {
	const pause = new Int32Array(new SharedArrayBuffer(PAUSE_BYTES));

	for (let waited = 0; waited < QUIT_WAIT; waited += END_STEP) {
		try {
			process.kill(pid, 0);
		} catch {
			return;
		}
		Atomics.wait(pause, 0, 0, END_STEP);
	}
};
export const viewsOf = (list) =>
	list.split(",").map((w) => {
		if (!VIEWS[w]) throw new Error(`no view ${w}`);

		return [w, ...VIEWS[w]];
	});

export const browserExecutable = (env = process.env) => {
	const commands = env.CHROME ? [env.CHROME] : BROWSER_COMMANDS;
	const directories = env.PATH?.split(delimiter) ?? [];

	for (const command of commands) {
		const candidates = COMMAND_WITH_FOLDER.test(command)
			? [resolve(command)]
			: directories.map((directory) => resolve(directory, command));
		for (const file of candidates) {
			try {
				if (!statSync(file, { throwIfNoEntry: false })?.isFile()) continue;
				accessSync(file, constants.X_OK);

				return file;
			} catch {
				/* Search the remaining candidates. */
			}
		}
	}
	throw new Error(
		env.CHROME
			? `CHROME is not an executable: ${env.CHROME}`
			: "Chrome or Chromium is required: set CHROME to the executable or put it on PATH",
	);
};

const readBrowserTargets = async (port) => {
	const origin = `http://127.0.0.1:${port}`;
	const read = async (path) =>
		(
			await fetch(origin + path, { signal: AbortSignal.timeout(SOCKET_WAIT) })
		).json();
	const [version, targets] = await Promise.all([
		read("/json/version"),
		read("/json/list"),
	]);

	return { endpoint: version.webSocketDebuggerUrl, targets };
};

const waitForBrowserEndpoint = (chrome, port) => {
	return new Promise((succeed, fail) => {
		let stderr = "";
		const finish = (error, endpoint) => {
			clearTimeout(deadline);
			chrome.stderr.off("data", read);
			chrome.off("exit", exited);
			if (error) fail(error);
			else succeed(endpoint);
		};
		const read = (chunk) => {
			stderr = (stderr + chunk).slice(-STARTUP_STDERR_BYTES);

			const endpoint = DEVTOOLS_LISTENING.exec(stderr)?.[1];

			if (endpoint) finish(null, endpoint);
			else if (stderr.includes("Cannot start http server for devtools")) {
				finish(new Error(`port ${port} belongs to another browser`));
			}
		};
		const exited = (code, signal) => {
			finish(
				new Error(
					`Chrome exited (${signal ?? code}) before opening port ${port}`,
				),
			);
		};
		const deadline = setTimeout(
			() => finish(new Error(`Chrome did not open port ${port}`)),
			SOCKET_WAIT,
		);

		chrome.stderr.on("data", read);
		chrome.once("exit", exited);
	});
};

const hasExited = (child) =>
	child.exitCode !== null || child.signalCode !== null;

const stopBrowser = async (child) => {
	if (hasExited(child)) return;

	const exited = once(child, "exit");
	let deadline;
	const grace = new Promise((release) => {
		deadline = setTimeout(release, QUIT_WAIT);
	});

	try {
		child.kill();
		await Promise.race([exited, grace]);
		if (!hasExited(child)) child.kill("SIGKILL");
		await exited;
	} finally {
		clearTimeout(deadline);
	}
};

const openBrowserSocket = async (socket) => {
	let deadline;

	try {
		await new Promise((succeed, fail) => {
			socket.addEventListener("open", succeed, { once: true });
			socket.addEventListener(
				"error",
				() => fail(new Error("the browser refused its socket")),
				{ once: true },
			);
			deadline = setTimeout(
				() =>
					fail(
						new Error(
							`no socket from the browser in ${SOCKET_WAIT / MILLISECONDS_PER_SECOND} s`,
						),
					),
				SOCKET_WAIT,
			);
		});
	} finally {
		clearTimeout(deadline);
	}
};

const recordPageErrors = (d, watchConsole, errors) => {
	if (d.method === "Runtime.exceptionThrown")
		errors.push(
			d.params.exceptionDetails.exception?.description?.split("\n")[0] ||
				d.params.exceptionDetails.text,
		);
	if (
		watchConsole &&
		d.method === "Runtime.consoleAPICalled" &&
		d.params.type === "error"
	) {
		const text = d.params.args
			.map((arg) => arg.description ?? arg.value ?? arg.type)
			.join(" ");
		errors.push(`console.error: ${text}`);
	}
	if (
		watchConsole &&
		d.method === "Log.entryAdded" &&
		d.params.entry.level === "error"
	) {
		const { text, url } = d.params.entry;
		errors.push(url ? `${text} (${url})` : text);
	}
};

const recordAnimationEvent = (d, started) => {
	if (d.method === "Animation.animationStarted")
		started.set(d.params.animation.id, {
			animation: d.params.animation,
			active: true,
		});
	if (d.method === "Animation.animationCanceled") {
		const record = started.get(d.params.id);
		if (record) record.active = false;
	}
};

const buildPageTransport = (socket, { hideScrollbars, watchConsole }) => {
	let id = 0,
		errors = [],
		rootFrame;
	let rootScrollbars = Promise.resolve();
	// Keep the full inventory for motion reports and the active records for still frames.
	const waiting = new Map(),
		started = new Map();
	socket.addEventListener("message", (m) => {
		const d = JSON.parse(m.data);

		if (d.id && waiting.has(d.id)) {
			const request = waiting.get(d.id);
			clearTimeout(request.timeout);
			waiting.delete(d.id);
			request.answer(d.result ?? d.error);
		}
		// Set the no-gutter test mode only in the top document, never in a sandboxed specimen frame.
		if (d.method === "Page.frameNavigated" && !d.params.frame.parentId)
			rootFrame = d.params.frame.id;
		if (hideScrollbars && d.method === "Runtime.executionContextCreated") {
			const context = d.params.context;
			if (context.auxData?.isDefault && context.auxData.frameId === rootFrame) {
				rootScrollbars = rawSend("Runtime.evaluate", {
					expression: NO_SCROLLBAR_ROOM,
					contextId: context.id,
				}).then(
					(result) => {
						if (result.exceptionDetails)
							errors.push(result.exceptionDetails.text);
					},
					(error) => {
						errors.push(error.message);
					},
				);
			}
		}
		recordAnimationEvent(d, started);
		recordPageErrors(d, watchConsole, errors);
	});
	socket.addEventListener("close", () => {
		for (const request of waiting.values()) {
			clearTimeout(request.timeout);
			request.fail(new Error("the browser closed its socket"));
		}
		waiting.clear();
	});
	const rawSend = (method, params = {}) =>
		new Promise((answer, fail) => {
			if (socket.readyState !== WebSocket.OPEN) {
				fail(new Error(`${method}: the browser socket is closed`));

				return;
			}

			const i = ++id;
			const timeout = setTimeout(() => {
				if (waiting.delete(i))
					fail(
						new Error(
							`${method}: no answer from the browser in ${ANSWER_WAIT / MILLISECONDS_PER_SECOND} s`,
						),
					);
			}, ANSWER_WAIT);

			waiting.set(i, { answer, fail, timeout });
			socket.send(JSON.stringify({ id: i, method, params }));
		});
	return {
		rawSend,
		started,
		waitForScrollbars: () => rootScrollbars,
		readErrors: () => errors.slice(),
		clearErrors: () => {
			errors = [];
		},
	};
};

const buildPageSender = ({ rawSend, waitForScrollbars }) => {
	let scheme = "light";
	let media = {};
	const applyMedia = async (params) => {
		const features = params.features ?? [];
		const requested = features.find(({ name }) => name === COLOR_SCHEME);

		if (requested && requested.value !== scheme)
			throw Error(
				"the active page does not declare the " +
					requested.value +
					" color scheme",
			);

		const result = await rawSend("Emulation.setEmulatedMedia", {
			...params,
			features: [
				...features.filter(({ name }) => name !== COLOR_SCHEME),
				{ name: COLOR_SCHEME, value: scheme },
			],
		});

		if (result?.message)
			throw Error(`Emulation.setEmulatedMedia: ${result.message}`);

		return result;
	};
	const send = async (method, params = {}) => {
		if (method === "Page.navigate" && params.url !== "about:blank") {
			scheme = resolveAddressScheme(params.url);
			await applyMedia(media);
		}
		if (method === "Emulation.setEmulatedMedia") {
			const result = await applyMedia(params);
			media = {
				...params,
				features: (params.features ?? []).filter(
					({ name }) => name !== COLOR_SCHEME,
				),
			};

			return result;
		}
		if (method === "Runtime.evaluate" || method === "Page.captureScreenshot")
			await waitForScrollbars();

		return rawSend(method, params);
	};
	return send;
};

const actOnField = async (page, s, js) => {
	const all = `[...document.querySelectorAll(${JSON.stringify(s.press || s.type || s.input)})]`;
	const words =
		s.text && s.press
			? `.filter((e) => (e.getAttribute('aria-label') || e.textContent).includes(${JSON.stringify(s.text)}))`
			: "";
	const el = `${all}${words}[${s.nth || 0}]`;

	if (s.press) {
		if (!(await page.press(el)))
			throw new Error(
				`nothing to press: ${s.press}${s.text ? ` "${s.text}"` : ""}`,
			);
	} else if (s.type)
		await js(
			`(() => { const e = ${el}; e.focus(); e.value = ${JSON.stringify(s.text)}; e.dispatchEvent(new Event('input', { bubbles: true })); })()`,
		);
	else
		await js(
			`(() => { const e = ${el}; e.value = String(${s.value}); ['input', 'change'].forEach((t) => e.dispatchEvent(new Event(t, { bubbles: true }))); })()`,
		);
};

const buildAnimationCommands = (started, send) => {
	const listAnimationIds = (loopsOnly) => animationIds(started, loopsOnly);
	const applyToAnimations = async (method, params, listRetryIds) => {
		if (!params.animations.length) return [];

		const missing = "Could not find animation with given id";
		const issue = (await send(method, params))?.message;

		if (!issue) return params.animations;
		if (issue !== missing) throw Error(`could not hold animations: ${issue}`);

		// A stale ID can fail the whole batch. Retry individually to keep holding the rest.
		const held = [];

		for (const animationId of listRetryIds()) {
			const failure = (
				await send(method, { ...params, animations: [animationId] })
			)?.message;

			if (!failure) held.push(animationId);
			else if (failure === missing) {
				const record = started.get(animationId);

				if (record) record.active = false;
			} else throw Error(`could not hold animations: ${failure}`);
		}

		return held;
	};
	return { listAnimationIds, applyToAnimations };
};

const buildPageInput = ({ js, send, settled, clearErrors }) => ({
	// Load with fresh storage so an earlier press cannot carry into this view. The navigation must stay on the requested origin.
	async load(
		url,
		{
			width,
			height,
			wait,
			touch = width < PHONE_BELOW,
			origin = "file://",
			scheme: loadScheme,
		},
	) {
		resolveAddressScheme(url, loadScheme);
		clearErrors();
		await this.restartAnimations();
		await send("Storage.clearDataForOrigin", {
			origin,
			storageTypes: "all",
		});
		await send("Emulation.setDeviceMetricsOverride", {
			width,
			height,
			deviceScaleFactor: 1,
			mobile: width < PHONE_BELOW,
		});
		await send("Emulation.setTouchEmulationEnabled", { enabled: touch });
		await send("Page.navigate", { url: "about:blank" });
		await sleep(BLANK_WAIT);
		await send("Page.navigate", { url });
		await sleep(wait);
		await js("document.fonts.ready.then(() => true)");
		await sleep(FONTS_SETTLE);
		if (settled) await this.settle({ holdLoops: true });

		const loaded = String(await js("location.href"));

		return origin === "file://"
			? loaded.startsWith("file:")
			: new URL(loaded).origin === origin;
	},
	// the element an expression finds, brought to the middle of the viewport and pressed as a visitor presses it: at
	// its centre by a pointer where the pointer reaches it, else (a skip link shown only to the keyboard, an
	// element under another) focused and pressed with Enter; false when the expression finds none
	async press(element) {
		const at = await js(`(() => { const e = ${element}; if (!e) return null;
          e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect();
          const x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
          if (hit && (hit === e || e.contains(hit))) return [x, y];
          e.focus(); return 'keyboard'; })()`);

		if (!at) return false;
		if (at === "keyboard") {
			await this.key("Enter");

			return true;
		}

		const [x, y] = at;

		for (const type of ["mousePressed", "mouseReleased"])
			await send("Input.dispatchMouseEvent", {
				type,
				x,
				y,
				button: "left",
				clickCount: 1,
			});

		return true;
	},
	async key(key) {
		const code = KEY_CODES.get(key) || 0;

		const buildKeyText = () => {
			if (key === "Enter") {
				return { text: "\r" };
			}
			if (key === " ") {
				return { text: " " };
			}
			return {};
		};
		await send("Input.dispatchKeyEvent", {
			type: "keyDown",
			key,
			code: key === " " ? "Space" : key,
			windowsVirtualKeyCode: code,
			...buildKeyText(),
		});
		await send("Input.dispatchKeyEvent", {
			type: "keyUp",
			key,
			code: key === " " ? "Space" : key,
			windowsVirtualKeyCode: code,
		});
	},
	// one step of a scene, done on the page as it stands, then `after` ms to settle; a step is one of
	//   { "press": "<css>", "text": "<its words>", "nth": 0 }   the element pressed (above)
	//   { "type": "<css>", "text": "<words>" }                   words typed into a field
	//   { "input": "<css>", "value": "<expression of e>" }      a field's value set, as a slider's drag ends
	//   { "expect": "<css>" }                                   an element that must match
	//   { "key": "Escape" }   { "wait": 1500 }
	//   { "call": "<expression>" }   the page's own interface called, as a sheet of its sounds plays one by name
	async act(s, after) {
		if (s.expect) {
			if (
				!(await js(
					`Boolean(document.querySelector(${JSON.stringify(s.expect)}))`,
				))
			) {
				throw new Error(`nothing matches the expected state: ${s.expect}`);
			}

			return;
		}
		if (s.wait) return sleep(s.wait);
		if (s.call) {
			await js(s.call);

			return sleep(after);
		}
		if (s.key) {
			await this.key(s.key);

			return sleep(after);
		}

		await actOnField(this, s, js);

		return sleep(after);
	},
});

const buildPageMotion = ({ js, send, started }) => {
	const told = (x) => {
		const s = x.source || {};

		return `${x.name || x.type} (${x.type}) delay ${s.delay} ms, ${s.duration} ms × ${s.iterations ?? "infinite"}, ${s.direction}, ${s.easing}`;
	};
	const { listAnimationIds, applyToAnimations } = buildAnimationCommands(
		started,
		send,
	);
	return {
		// the score of what the page played since the last call (read by the score module), each moment written as its
		// distance from the first, and the score emptied
		async heard() {
			return relativeScore(
				(await js("(window.__score || []).splice(0)")) || [],
			);
		},
		async restartAnimations() {
			started.clear();
			await send("Animation.setPlaybackRate", { playbackRate: 1 });
		},
		// Settle entrances and interface transitions at the browser's own finish time.
		async settle({ holdLoops = false } = {}) {
			await js(`(async () => {
          const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
          await frame();
          for (const animation of document.getAnimations()) {
            const { endTime } = animation.effect.getComputedTiming();
            // The timer bar carries game time and should stay at the sampled reading.
            const isClock = animation.effect.target?.matches?.('.bar-fill');
            if (!isClock && Number.isFinite(endTime)) {
              animation.finish();
            } else if (${holdLoops}) {
              animation.pause();
              animation.currentTime = 0;
            }
          }
          await frame();
          await frame();
        })()`);
		},
		// Chrome records animations inside SVG references that document.getAnimations() cannot see.
		async hold(at, { loopsOnly = false } = {}) {
			// Timed motion snapshots stop the page's clock and finish transitions.
			// Still frames seek only loops so finite animations keep their existing settlement.
			const own = `document.getAnimations().forEach((animation) => {
				if (${loopsOnly}) {
					if (animation.effect?.getTiming().iterations !== Infinity) return;
				} else if (animation instanceof CSSTransition) {
					animation.finish();
					return;
				}
				animation.pause();
				animation.currentTime = ${at};
			})`;

			if (!loopsOnly)
				await send("Animation.setPlaybackRate", { playbackRate: 0 });
			await js(own);
			await sleep(HOLD_SETTLE);

			const ids = listAnimationIds(loopsOnly);
			const pause = { animations: ids, paused: true };

			if (loopsOnly) {
				const held = await applyToAnimations("Animation.setPaused", pause, () =>
					listAnimationIds(true),
				);

				await js(own);
				// Let Chrome settle the pause before setting the still frame's exact phase.
				await js(
					"new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))",
				);

				const sought = await applyToAnimations(
					"Animation.seekAnimations",
					{ animations: held, currentTime: at },
					() => held,
				);

				return sought.length;
			}
			const held = await applyToAnimations("Animation.setPaused", pause, () =>
				listAnimationIds(false),
			);
			const sought = await applyToAnimations(
				"Animation.seekAnimations",
				{ animations: held, currentTime: at },
				() => held,
			);
			await js(own);

			return sought.length;
		},
		// the animations started since the last load, each as a reader names it, in a fixed order (the interface's
		// transitions left out: they are run to their end, never compared)
		animations: ({ activeOnly = false } = {}) =>
			animationIds(started, false, { activeOnly })
				.map((animationId) => started.get(animationId).animation)
				.map(told)
				.sort((first, second) =>
					first < second ? -1 : Number(first > second),
				),
		// A motion sample has already chosen its phase with hold(at).
		async captureFrame({ holdLoops = true, ...capture } = {}) {
			if (holdLoops) await this.hold(0, { loopsOnly: true });

			const { data, message } = await send("Page.captureScreenshot", {
				...capture,
				format: "png",
			});

			if (!data) throw Error(`could not capture frame: ${message}`);

			return Buffer.from(data, "base64");
		},
	};
};

const buildPageCommands = ({
	js,
	send,
	settled,
	quit,
	started,
	readErrors,
	clearErrors,
}) => ({
	js,
	send,
	// the errors the page's scripts threw since the last load
	errors: readErrors,
	clearErrors,
	...buildPageInput({ js, send, settled, clearErrors }),
	...buildPageMotion({ js, send, started }),
	close: quit,
});

export const browser = async (
	port,
	{
		settled = false,
		steady = false,
		fixedClock = false,
		score = false,
		watchConsole = false,
		softwareRaster = false,
		hideScrollbars = true,
		env = process.env,
		readTargets = readBrowserTargets,
		socketFor = (address) => new WebSocket(address),
	} = {},
) => {
	const executable = browserExecutable(env);
	const profile = mkdtempSync(
		join(resolveScratchParent(ROOT, REPOSITORY_SCRATCH, env), "tests-profile-"),
	);
	const chrome = spawn(
		executable,
		[
			"--headless=new",
			`--remote-debugging-port=${port}`,
			`--user-data-dir=${profile}`,
			"--no-first-run",
			"--use-mock-keychain",
			...(hideScrollbars ? ["--hide-scrollbars"] : []),
			"--mute-audio",
			...(softwareRaster ? ["--disable-gpu"] : []),
			"about:blank",
		],
		{ stdio: ["ignore", "ignore", "pipe"] },
	);
	const dropProfile = () =>
		rmSync(profile, { recursive: true, force: true, maxRetries: REMOVE_TRIES });

	try {
		await once(chrome, "spawn");
	} catch (error) {
		dropProfile();
		throw new Error(`could not start ${executable}: ${error.message}`, {
			cause: error,
		});
	}

	// a run that ends any way but by close (a failure, an exit, a stop from outside) takes its browser and its profile
	// with it, so no browser is left holding the port and no profile is left in the system's temp folder
	const onExit = () => {
		if (!hasExited(chrome)) {
			chrome.kill("SIGKILL");
			waitForEnd(chrome.pid);
		}
		dropProfile();
	};
	const onSignal = () => process.exit(STOPPED);

	process.once("exit", onExit);
	for (const signal of STOP_SIGNALS) process.once(signal, onSignal);

	let socket;
	let closing;
	const quit = () => {
		closing ??= (async () => {
			try {
				socket?.close();
			} finally {
				await stopBrowser(chrome);
				// A crash handler can outlive Chrome with the other end of its inherited stderr pipe.
				chrome.stderr.destroy();
				dropProfile();
				process.off("exit", onExit);
				for (const signal of STOP_SIGNALS) process.off(signal, onSignal);
			}
		})();

		return closing;
	};

	try {
		const endpoint = await waitForBrowserEndpoint(chrome, port);
		let response;
		let lastError;
		for (
			let attempt = 0;
			attempt < TRIES && !response && !hasExited(chrome);
			attempt++
		) {
			try {
				response = await readTargets(port);
			} catch (error) {
				lastError = error;
				await sleep(TRY_GAP);
			}
		}
		if (!response)
			throw new Error(`no browser on port ${port}`, { cause: lastError });
		if (response.endpoint !== endpoint)
			throw new Error(`port ${port} belongs to another browser`);
		if (!Array.isArray(response.targets))
			throw new Error(`invalid debugging targets on port ${port}`);
		const target = response.targets.find(
			(candidate) =>
				candidate?.type === "page" && candidate.webSocketDebuggerUrl,
		);
		if (!target) throw new Error(`no page target on port ${port}`);
		const address = new URL(target.webSocketDebuggerUrl);
		if (
			address.protocol !== "ws:" ||
			address.hostname !== "127.0.0.1" ||
			Number(address.port) !== Number(port)
		) {
			throw new Error(`invalid page socket on port ${port}`);
		}
		socket = socketFor(address.href);
		await openBrowserSocket(socket);
		const transport = buildPageTransport(socket, {
			hideScrollbars,
			watchConsole,
		});
		const send = buildPageSender(transport);
		const js = async (expression) =>
			(
				await send("Runtime.evaluate", {
					expression,
					returnByValue: true,
					awaitPromise: true,
				})
			).result?.value;
		await send("Page.enable");
		await send("Runtime.enable");
		await send("Animation.enable");
		if (watchConsole) await send("Log.enable");
		// a headless tab has no window focus until an input reaches it, so :focus would match nothing; a person's window has it
		await send("Emulation.setFocusEmulationEnabled", { enabled: true });
		if (steady) {
			await send("Page.addScriptToEvaluateOnNewDocument", {
				source: steadySource(fixedClock),
			});
			await send("Emulation.setTimezoneOverride", { timezoneId: CLOCK_ZONE });
		}
		if (score)
			await send("Page.addScriptToEvaluateOnNewDocument", { source: SCORE });

		return buildPageCommands({ js, send, settled, quit, ...transport });
	} catch (e) {
		await quit();
		throw e;
	}
};
