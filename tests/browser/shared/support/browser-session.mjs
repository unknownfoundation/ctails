import { setTimeout as wait } from "node:timers/promises";
import { SCORE, relativeScore } from "./score.mjs";
import { animationIds } from "./animation-ids.mjs";
import { PHONE_BELOW, viewsOf as namedViews } from "./viewports.mjs";

const NET_ERR_PATTERN = /\bnet::ERR_[A-Z_]+\b/;

export { PHONE_BELOW };

let activeSession;
const comparison = process.env.CTALES_PLAYWRIGHT
	? undefined
	: await import(
			"../../../../scripts/shared/browser-preview/chrome-devtools-session.mjs"
		);
const EXPECTED_STATE_WAIT_MS = 5000;
const FONTS_SETTLE_MS = 120;
const ANIMATION_SETTLE_MS = 150;

export const sleep = comparison?.sleep ?? wait;

export const viewsOf = comparison?.viewsOf ?? namedViews;

export const withPlaywrightBrowser = async ({
	browserDriver,
	settings,
	use,
	launchSoftwareRaster,
}) => {
	let softwareBrowser;
	const selectBrowser = (softwareRaster) => {
		if (!softwareRaster) return browserDriver;
		softwareBrowser ??= launchSoftwareRaster();
		return softwareBrowser;
	};
	activeSession = { selectBrowser, settings };
	try {
		await use();
	} finally {
		activeSession = undefined;
		const software = await softwareBrowser?.catch(() => undefined);
		await software?.close();
	}
};

const hideScrollbarRoom = () => {
	if (window !== window.top) return;
	const hide = () =>
		document.documentElement.style.setProperty("scrollbar-width", "none");
	if (document.documentElement) hide();
	else {
		const observer = new MutationObserver(() => {
			if (!document.documentElement) return;
			hide();
			observer.disconnect();
		});
		observer.observe(document, { childList: true });
	}
};

const observeAnimations = async (session, page) => {
	const started = new Map();
	const send = (method, options) => session.send(method, options);
	session.on("Animation.animationStarted", ({ animation }) => {
		started.set(animation.id, { animation, active: true });
	});
	session.on("Animation.animationCanceled", ({ id }) => {
		const record = started.get(id);
		if (record) record.active = false;
	});
	await send("Animation.enable");
	const sendToAnimations = async (method, parameters, ids) => {
		if (!ids.length) return [];
		try {
			await send(method, { ...parameters, animations: ids });
			return ids;
		} catch (error) {
			if (!error.message.includes("Could not find animation with given id"))
				throw error;
		}
		const held = [];
		for (const id of ids) {
			try {
				await send(method, { ...parameters, animations: [id] });
				held.push(id);
			} catch (error) {
				if (!error.message.includes("Could not find animation with given id"))
					throw error;
				const record = started.get(id);
				if (record) record.active = false;
			}
		}
		return held;
	};
	const hold = async (at, { loopsOnly = false } = {}) => {
		const holdPageAnimations = () =>
			page.evaluate(
				({ at: heldAt, loopsOnly: holdLoopsOnly }) => {
					for (const animation of document.getAnimations()) {
						if (
							holdLoopsOnly &&
							animation.effect?.getTiming().iterations !== Infinity
						)
							continue;
						if (!holdLoopsOnly && animation instanceof CSSTransition) {
							animation.finish();
							continue;
						}
						animation.pause();
						animation.currentTime = heldAt;
					}
				},
				{ at, loopsOnly },
			);
		if (!loopsOnly)
			await send("Animation.setPlaybackRate", { playbackRate: 0 });
		await holdPageAnimations();
		await sleep(ANIMATION_SETTLE_MS);
		const ids = animationIds(started, loopsOnly);
		if (loopsOnly) {
			const paused = await sendToAnimations(
				"Animation.setPaused",
				{ paused: true },
				ids,
			);
			await holdPageAnimations();
			await page.evaluate(
				() =>
					new Promise((resolve) =>
						requestAnimationFrame(() => requestAnimationFrame(resolve)),
					),
			);
			return (
				await sendToAnimations(
					"Animation.seekAnimations",
					{ currentTime: at },
					paused,
				)
			).length;
		}
		const paused = await sendToAnimations(
			"Animation.setPaused",
			{ paused: true },
			ids,
		);
		const held = await sendToAnimations(
			"Animation.seekAnimations",
			{ currentTime: at },
			paused,
		);
		await holdPageAnimations();
		return held.length;
	};
	return {
		hold,
		restartAnimations: async () => {
			started.clear();
			await send("Animation.setPlaybackRate", { playbackRate: 1 });
		},
		animations: ({ activeOnly = false } = {}) =>
			animationIds(started, false, { activeOnly })
				.map((id) => started.get(id).animation)
				.map(
					({ name, type, source = {} }) =>
						`${name || type} (${type}) delay ${source.delay} ms, ${source.duration} ms × ${source.iterations ?? "infinite"}, ${source.direction}, ${source.easing}`,
				)
				.sort((first, second) => {
					const firstText = String(first);
					const secondText = String(second);
					return (
						Number(firstText > secondText) - Number(firstText < secondText)
					);
				}),
	};
};

const setBrowserMetrics = async ({ page, session, method, viewport }) => {
	const { width, height } = viewport;
	// Playwright crops screenshots to the size it tracks, even after a CDP viewport change.
	await page.setViewportSize({ width, height });
	return session.send(method, viewport);
};

const loadPage = async (page, url) => {
	try {
		await page.goto(url, { waitUntil: "load" });
		return true;
	} catch (error) {
		if (!NET_ERR_PATTERN.test(error.message)) throw error;
		return false;
	}
};

const useSceneActions = ({ page, js, press, key }) => {
	const actOnElement = async (step) => {
		const matches = `[...document.querySelectorAll(${JSON.stringify(step.press ?? step.input)})]`;
		const byName =
			step.text && step.press
				? `.filter((element) => (element.getAttribute("aria-label") || element.textContent).includes(${JSON.stringify(step.text)}))`
				: "";
		const element = `${matches}${byName}[${step.nth ?? 0}]`;
		if (step.press) {
			if (!(await press(element)))
				throw new Error(`nothing to press: ${step.press}`);
			return;
		}
		await js(`(() => { const element = ${element}; element.value = String(${step.value});
			for (const type of ["input", "change"]) element.dispatchEvent(new Event(type, { bubbles: true })); })()`);
	};
	return async (step, after) => {
		if (step.expect) {
			// the state arrives after the press that leads to it; the wait ends the moment it does
			try {
				await page
					.locator(step.expect)
					.first()
					.waitFor({ state: "attached", timeout: EXPECTED_STATE_WAIT_MS });
			} catch (error) {
				throw new Error(`nothing matches the expected state: ${step.expect}`, {
					cause: error,
				});
			}
			return;
		}
		if (step.wait) return sleep(step.wait);
		if (step.call) await js(step.call);
		else if (step.key) await key(step.key);
		else if (step.type)
			await page
				.locator(step.type)
				.nth(step.nth ?? 0)
				.fill(step.text);
		else await actOnElement(step);
		await sleep(after);
	};
};

/**
 * @param {{
 *   addInitScript: (script: {content: string}) => Promise<{dispose: () => Promise<void>}>,
 *   setViewportSize: (viewport: {width: number, height: number}) => Promise<void>
 * }} page
 * @param {{send: (method: string, options: object) => Promise<unknown>}} session
 * @param {{steady: boolean | undefined, timezoneId: string}} settings
 */
const buildSessionSender = (page, session, { steady, timezoneId }) => {
	const initScripts = new Map();
	let nextInitScript = 0;
	return async (method, options) => {
		try {
			// Playwright owns the page's document initialization across renderer changes.
			if (method === "Page.addScriptToEvaluateOnNewDocument") {
				const script = await page.addInitScript({ content: options.source });
				const identifier = String(++nextInitScript);
				initScripts.set(identifier, script);
				return { identifier };
			}
			if (method === "Page.removeScriptToEvaluateOnNewDocument") {
				const script = initScripts.get(options.identifier);
				if (!script)
					return {
						message: `No initialization script for ${options.identifier}`,
					};
				await script.dispose();
				initScripts.delete(options.identifier);
				return {};
			}
			if (method === "Emulation.setDeviceMetricsOverride")
				return await setBrowserMetrics({
					page,
					session,
					method,
					viewport: options,
				});
			if (
				method === "Emulation.setTimezoneOverride" &&
				steady &&
				options.timezoneId === timezoneId
			)
				return {};
			return await session.send(method, options);
		} catch (error) {
			if (
				!(
					error instanceof Error &&
					error.message.startsWith(
						`cdpSession.send: Protocol error (${method}): `,
					)
				)
			)
				throw error;
			return { message: error.message.split(`(${method}): `)[1] };
		}
	};
};

const openSession = async (browserDriver, use, options) => {
	const {
		steady,
		fixedClock,
		score,
		watchConsole,
		settled,
		hideScrollbars = true,
		timezoneId = "UTC",
	} = options;
	const context = await browserDriver.newContext({
		viewport: use.viewport,
		hasTouch: use.hasTouch,
		isMobile: use.isMobile,
		...(steady ? { timezoneId } : {}),
		permissions: ["screen-wake-lock"],
	});
	try {
		if (hideScrollbars) await context.addInitScript(hideScrollbarRoom);
		if (steady) {
			const { steadySource } = await import(
				"../../../../scripts/shared/browser-preview/chrome-devtools-session.mjs"
			);
			await context.addInitScript(steadySource(fixedClock));
		}
		if (score) await context.addInitScript(SCORE);
		const page = await context.newPage();
		const session = await context.newCDPSession(page);
		await session.send("Page.enable");
		await session.send("Runtime.enable");
		await session.send("Emulation.setFocusEmulationEnabled", { enabled: true });
		const send = buildSessionSender(page, session, { steady, timezoneId });
		const motion = await observeAnimations(session, page);
		let errors = [];
		page.on("pageerror", (error) => errors.push(error.message));
		if (watchConsole)
			page.on("console", (message) => {
				if (message.type() === "error")
					errors.push(`console.error: ${message.text()}`);
			});
		const js = async (expression, { navigating = false } = {}) => {
			try {
				return await page.evaluate(expression);
			} catch (error) {
				if (
					navigating &&
					error instanceof Error &&
					error.message.includes(
						"Execution context was destroyed, most likely because of a navigation",
					)
				)
					return false;
				throw error;
			}
		};
		const key = (storageKey) =>
			page.keyboard.press(storageKey === " " ? "Space" : storageKey);
		const press = async (element) => {
			const target = await js(`(() => {
				const element = ${element};
				if (!element) return null;
				element.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
				const box = element.getBoundingClientRect();
				const x = box.left + box.width / 2;
				const y = box.top + box.height / 2;
				if (element.contains(document.elementFromPoint(x, y))) return { x, y };
				element.focus();
				return "keyboard";
			})()`);
			if (!target) return false;
			if (target === "keyboard") await key("Enter");
			else await page.mouse.click(target.x, target.y);
			return true;
		};
		const settle = ({ holdLoops = false } = {}) =>
			page.evaluate(async (shouldHoldLoops) => {
				const frame = () =>
					new Promise((resolve) => requestAnimationFrame(resolve));
				await frame();
				for (const animation of document.getAnimations()) {
					const { endTime } = animation.effect.getComputedTiming();
					const isClock = animation.effect.target?.matches?.(".bar-fill");
					if (!isClock && Number.isFinite(endTime)) animation.finish();
					else if (shouldHoldLoops) {
						animation.pause();
						animation.currentTime = 0;
					}
				}
				await frame();
				await frame();
			}, holdLoops);
		const load = async (
			url,
			{
				width,
				height,
				wait: waitMs,
				touch = width < PHONE_BELOW,
				origin = "file://",
			},
		) => {
			errors = [];
			await motion.restartAnimations();
			await session.send("Storage.clearDataForOrigin", {
				origin,
				storageTypes: "all",
			});
			await setBrowserMetrics({
				page,
				session,
				method: "Emulation.setDeviceMetricsOverride",
				viewport: {
					width,
					height,
					deviceScaleFactor: 1,
					mobile: width < PHONE_BELOW,
				},
			});
			await session.send("Emulation.setTouchEmulationEnabled", {
				enabled: touch,
			});
			await page.goto("about:blank");
			if (!(await loadPage(page, url))) return false;
			await sleep(waitMs);
			await js("document.fonts.ready.then(() => true)");
			await sleep(FONTS_SETTLE_MS);
			if (settled) await settle({ holdLoops: true });
			return origin === "file://"
				? page.url().startsWith("file:")
				: new URL(page.url()).origin === origin;
		};
		const act = useSceneActions({ page, js, press, key });
		const heard = async () =>
			relativeScore(await js("(window.__score || []).splice(0)"));
		const captureFrame = async ({ holdLoops = true, clip } = {}) => {
			if (holdLoops) await motion.hold(0, { loopsOnly: true });
			// Capture the same compositor viewport as the DevTools driver. Clips are document coordinates.
			const { data } = await session.send("Page.captureScreenshot", {
				format: "png",
				...(clip ? { clip } : {}),
			});
			return Buffer.from(data, "base64");
		};
		return {
			page,
			js,
			send,
			press,
			key,
			load,
			act,
			heard,
			captureFrame,
			settle,
			...motion,
			errors: () => [...errors],
			clearErrors: () => {
				errors = [];
			},
			close: () => context.close(),
		};
	} catch (error) {
		await context.close();
		throw error;
	}
};

export const browser = async (port, options = {}) => {
	if (activeSession)
		return openSession(
			await activeSession.selectBrowser(options.softwareRaster),
			activeSession.settings,
			options,
		);
	if (!comparison)
		throw new Error("open a browser session inside a Playwright fixture");
	return comparison.browser(port, options);
};
