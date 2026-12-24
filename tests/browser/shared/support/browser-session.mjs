import { listProductsInBarOrder } from "../../../../src/shared/build/places.mjs";
import {
	buildSourceFileReader,
	ROOT,
} from "../../../../src/shared/build/source-files.mjs";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import { SCORE, relativeScore } from "./score.mjs";
import { observeAnimations } from "./browser-animations.mjs";
import {
	DESKTOP_PROJECT,
	PHONE_BELOW,
	viewsOf as namedViews,
} from "./viewports.mjs";

const sources = buildSourceFileReader(ROOT);
const productSchemes = new Map();
const COLOR_SCHEME = "prefers-color-scheme";

const readProductScheme = (product) => {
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

const NET_ERR_PATTERN = /\bnet::ERR_[A-Z_]+\b/;

export { PHONE_BELOW };

let activeSession;

const EXPECTED_STATE_WAIT_MS = 5000;

const FONTS_SETTLE_MS = 120;

export const sleep = wait;

export const viewsOf = namedViews;

export const settleDocumentAnimations = async ({
	holdLoops,
	preservePaused = false,
}) => {
	const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
	await frame();
	for (const animation of document.getAnimations()) {
		// A specimen can deliberately hold a finite animation at its displayed state.
		if (preservePaused && animation.playState === "paused") continue;
		const { endTime } = animation.effect.getComputedTiming();
		const isClock = animation.effect.target?.matches?.(".bar-fill");
		if (!isClock && Number.isFinite(endTime)) animation.finish();
		else if (holdLoops) {
			animation.pause();
			animation.currentTime = 0;
		}
	}
	await frame();
	await frame();
};

// A still review capture can pin the product's monotonic clock while browser motion settles.
export const loadFramePage = async ({ page, url, options, pinClock }) => {
	if (!pinClock) return page.load(url, options);
	const added = await page.send("Page.addScriptToEvaluateOnNewDocument", {
		source: "if (location.protocol === 'file:') performance.now = () => 0;",
	});
	if (!added.identifier)
		throw Error(added.message ?? "review clock was not pinned");
	let loaded, removed;
	try {
		loaded = await page.load(url, options);
	} finally {
		removed = await page.send("Page.removeScriptToEvaluateOnNewDocument", {
			identifier: added.identifier,
		});
	}
	if (removed.message) throw Error(removed.message);
	return loaded;
};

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

// A standalone review retains the product-declared scheme together with the other requested media features.
export const standaloneMedia = (send) => {
	let scheme = "light";
	let media = { features: [] };
	const apply = async () => {
		const result = await send("Emulation.setEmulatedMedia", {
			...media,
			features: [...media.features, { name: COLOR_SCHEME, value: scheme }],
		});
		if (result?.message)
			throw Error(`Emulation.setEmulatedMedia: ${result.message}`);
		return result;
	};
	return {
		send: async (method, options = {}) => {
			if (method !== "Emulation.setEmulatedMedia") return send(method, options);
			media = {
				...options,
				features: (options.features ?? []).filter(
					({ name }) => name !== COLOR_SCHEME,
				),
			};
			return apply();
		},
		select: async (url, requested) => {
			scheme = resolveAddressScheme(url, requested);
			await apply();
		},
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
		ownsBrowser = false,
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
			const { steadySource } = await import("./steady-source.mjs");
			await context.addInitScript(steadySource(fixedClock));
		}
		if (score) await context.addInitScript(SCORE);
		const page = await context.newPage();
		const session = await context.newCDPSession(page);
		await session.send("Page.enable");
		await session.send("Runtime.enable");
		await session.send("Emulation.setFocusEmulationEnabled", { enabled: true });
		const sendToPage = buildSessionSender(page, session, {
			steady,
			timezoneId,
		});
		const media = ownsBrowser ? standaloneMedia(sendToPage) : null;
		const send = media?.send ?? sendToPage;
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
			page.evaluate(settleDocumentAnimations, { holdLoops });
		const load = async (
			url,
			{
				width,
				height,
				wait: waitMs,
				touch = width < PHONE_BELOW,
				scheme,
				origin = new URL(url).origin === "null"
					? "file://"
					: new URL(url).origin,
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
			if (media && url !== "about:blank") await media.select(url, scheme);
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
			close: async () => {
				try {
					await context.close();
				} finally {
					if (ownsBrowser) await browserDriver.close();
				}
			},
		};
	} catch (error) {
		await context.close();
		throw error;
	}
};

export const browser = async (_port, options = {}) => {
	if (activeSession)
		return openSession(
			await activeSession.selectBrowser(options.softwareRaster),
			activeSession.settings,
			options,
		);
	// Standalone review commands use the same installed browser as the Playwright fixtures.
	const { chromium } = createRequire(import.meta.url)("@playwright/test");
	if (typeof chromium?.launch !== "function")
		throw new Error("Playwright Chromium launcher is unavailable");
	const driver = await chromium.launch({
		ignoreDefaultArgs: ["--hide-scrollbars"],
		args: options.softwareRaster ? ["--disable-gpu"] : [],
	});
	try {
		return await openSession(driver, DESKTOP_PROJECT, {
			...options,
			ownsBrowser: true,
		});
	} catch (error) {
		await driver.close();
		throw error;
	}
};
