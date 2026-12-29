// What the design system offers from a site's registry opens in the review build: each menu state and each animation.
import assert from "node:assert/strict";
import { join } from "node:path";
import { knownAs, ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { reachedState } from "../support/addresses/registered.mjs";
import { forestStateLabels } from "../support/addresses/forest-state-labels.mjs";
import { readSiteMenu } from "../../../../scripts/design-system/read-site-menu.mjs";
import { renderMenuPage } from "../../../../scripts/design-system/render-menu-page.mjs";
import { listTitledSites } from "../../../../scripts/design-system/read-site-menu.mjs";
import {
	framePixelDigest,
	pixelsAt,
} from "../../../../scripts/shared/testing/pixels.mjs";
import { registry, roots } from "../../../../scripts/shared/testing/roots.mjs";
import { browser, sleep } from "../support/browser-session.mjs";
import { dispatchMousePress } from "../support/dispatch-mouse-press.mjs";
import { DESKTOP, PHONE, PORT } from "../support/look/built-pages.mjs";
import { openPreviewSession } from "../support/preview-fixture.mjs";
import { test } from "../support/register-case.mjs";

// The distance between the sampled points of a picture is less than the smallest control, so a page with anything on it shows it.
const SAMPLE_STEP_PX = 12;

const MOTION_STARTS_WITHIN_MS = 3000;

// A state that deals a fresh table is reached when its last card has landed.
const STATE_REACHED_WITHIN_MS = 10000;

const MOTION_READ_EVERY_MS = 50;

const isBlank = (picture, { width, height }) => {
	const points = [];
	for (let y = 0; y < height; y += SAMPLE_STEP_PX)
		for (let x = 0; x < width; x += SAMPLE_STEP_PX) points.push([x, y]);
	return new Set(pixelsAt(picture, points).map(String)).size === 1;
};

// A running timer or a cloud drifting elsewhere cannot stand in for the subject of a press.
const pressedMotion = ({ press, group, choice }, site) => {
	if (press.includes("masthead-logo"))
		return {
			cloudforest: ".masthead-logo.motion-twinkle .masthead-twinkle",
			cloudballoon: ".masthead-aerostat.is-again",
			cloudsoup: ".soup-bits b",
			cloudsunset: ".masthead-logo.is-again .masthead-sun",
		}[site];
	if (press.includes("critter-"))
		return press.includes("hedgehog")
			? `${press}.acting .hedgehog-head`
			: `${press}.acting .critter-body`;
	if (press.includes("data-choice"))
		return choice === "right" ? ".sun-right .rays" : ".sun-wrong .pass";
	if (press.includes("question.is-current"))
		return group === "report" ? ".ending .flag-cloth" : ".question.is-current";
	if (press.includes("data-verdict"))
		return group === "ladder"
			? ".seat.is-asked .rung-bar progress"
			: ".question-verdict .verdict";
	if (press.includes("data-game-go")) return ".turn-light";
	if (press.includes("data-notice")) return ".page-notice";
	if (press.startsWith("[data-play="))
		return `${press} :is(.play-sink,.play-glow,.play-slide,.play-dusk,.play-under,.play-turn,.play-drop)`;
	if (press.includes(".pick")) return ".in-flight, .pile-flight";
	if (press.includes(".aerostat")) return ".lift > .aerostat";
	return {
		".sun": ".sun-right .rays",
		".sun-disc": ".sun-disc",
		".close-heron": ".close-heron.is-off",
		".set-next": ".table-setup-page",
		".set-back": ".table-setup-page",
		"#start": ".dealing-card",
		"#draw-card": ".dealing-card",
		".show-ans": ".question-window .answer",
		".row-knob": ".rows > li",
	}[press];
};

// The light and the progress bar move directly to their new position. Flash replaces the clue in place.
const watchSubject = (target) => {
	const existing = new Set(document.getAnimations());
	const observed = new Map();
	const readPosition = () => {
		const subject = document.querySelector(target);
		if (!subject) return;
		if (subject.matches("progress")) return subject.value;
		if (subject.matches(".turn-light")) {
			const { x, y } = subject.getBoundingClientRect();
			return [x, y].join(",");
		}
		if (subject.matches(".answer")) return subject.textContent;
	};
	const before = readPosition();
	window.subjectMoved = false;
	const advances = (motion) => {
		if (
			existing.has(motion) ||
			!motion.effect?.target?.matches(target) ||
			motion.playState !== "running"
		)
			return false;
		const progress = motion.effect.getComputedTiming().progress;
		const time = motion.currentTime;
		if (!(Number.isFinite(progress) && Number.isFinite(time))) return false;
		const earlier = observed.get(motion);
		observed.set(motion, { time, progress });
		return (
			earlier !== undefined &&
			time > earlier.time &&
			progress !== earlier.progress
		);
	};
	const watch = () => {
		const position = readPosition();
		window.subjectMoved =
			(position !== undefined && position !== before) ||
			document.getAnimations().some(advances);
		if (!window.subjectMoved) requestAnimationFrame(watch);
	};
	watch();
};

const waitForMotion = async (tab) => {
	const last = Date.now() + MOTION_STARTS_WITHIN_MS;
	while (!tab.animations().length && Date.now() < last)
		await sleep(MOTION_READ_EVERY_MS);
	return tab.animations();
};

const session = openPreviewSession(() =>
	browser(PORT, { steady: true, settled: true }),
);

const waitForRegisteredState = async (
	tab,
	{ site, state, name, phone, labels },
) => {
	try {
		await tab.page.waitForFunction(
			reachedState,
			{ product: site, address: knownAs(state), phone, forestLabels: labels },
			{ timeout: STATE_REACHED_WITHIN_MS },
		);
	} catch (error) {
		throw new Error(`${name}: expected ${state.shows}`, { cause: error });
	}
};

const registerStateCase = ({ site, build, states, view, device }) => {
	test(`every menu state of ${site} opens with a picture and no error at ${view.width} ${device}`, async () => {
		const { tab } = session;
		const faults = [];
		const stateByPicture = new Map();
		const labels = site === "cloudforest" ? forestStateLabels(ROOT) : undefined;

		for (const state of states) {
			if (state.device === "mobile" && view !== PHONE) continue;
			const name = `${state.group}/${state.choice}`;
			if (!(await tab.load(build.url(state.page, state.state), view))) {
				faults.push(`${name}: did not open`);
				continue;
			}
			await waitForRegisteredState(tab, {
				site,
				state,
				name,
				phone: view === PHONE,
				labels,
			});
			const picture = await tab.captureFrame();
			faults.push(...tab.errors().map((error) => `${name}: ${error}`));
			if (isBlank(picture, view)) faults.push(`${name}: blank`);

			const digest = framePixelDigest(picture);
			if (stateByPicture.has(digest))
				faults.push(`${name}: same picture as ${stateByPicture.get(digest)}`);
			else stateByPicture.set(digest, name);
		}

		assert.deepEqual(faults, []);
	});
};

// Sample before the browser paints, including frames while a part is still arriving.
// A page read without its script carries About open below its foot: that is not on the screen.
const watchScreens = () => {
	const pictures = [];
	const record = () => {
		const body = document.body;
		if (
			body?.checkVisibility({ opacityProperty: true }) &&
			body.getClientRects().length
		) {
			const shown = [
				...body.querySelectorAll("[data-state], dialog[open], [role=alert]"),
			]
				.filter(
					(element) =>
						element.checkVisibility() &&
						element.getClientRects().length &&
						!(
							element.matches("dialog") &&
							element.getBoundingClientRect().top >= innerHeight
						),
				)
				.map(
					(element) =>
						element.dataset.state ?? element.id ?? element.textContent,
				);
			pictures.push(JSON.stringify(shown));
		}
		requestAnimationFrame(record);
	};
	window.readPictures = () => [...new Set(pictures)];
	requestAnimationFrame(record);
};

const registerOpeningCase = ({ site, build, states }) => {
	test(`every menu state of ${site} shows its own screen from the first paint on its device`, async () => {
		const { tab } = session;
		const faults = [];
		const { identifier } = await tab.send(
			"Page.addScriptToEvaluateOnNewDocument",
			{
				source: `(${watchScreens})();`,
			},
		);
		try {
			for (const state of states) {
				const name = `${state.group}/${state.choice}`;
				if (
					!(await tab.load(
						build.url(state.page, state.state),
						state.device === "mobile" ? PHONE : DESKTOP,
					))
				) {
					faults.push(`${name}: did not open`);
					continue;
				}
				const pictures = await tab.js(
					"new Promise(resolve => requestAnimationFrame(() => resolve(window.readPictures())))",
				);
				if (pictures.length !== 1)
					faults.push(`${name}: ${pictures.join(" then ")}`);
				if (
					state.state === "?screen=question&dialog=leave" &&
					!(await tab.js(
						'document.querySelector("#dialog-leave[open]")?.contains(document.activeElement)',
					))
				)
					faults.push(`${name}: the dialog has no focus`);
			}
		} finally {
			await tab.send("Page.removeScriptToEvaluateOnNewDocument", {
				identifier,
			});
		}
		assert.deepEqual(faults, []);
	});
};

const registerAnimationCase = ({ site, build, animation }) => {
	test(`animation "${animation.group}/${animation.choice}" of ${site} moves its subject at ${DESKTOP.width} @desktop`, async () => {
		const { tab } = session;
		assert.ok(
			await tab.load(build.url(animation.page, animation.state), DESKTOP),
		);
		if (animation.press) {
			const selector = pressedMotion(animation, site);
			assert.ok(selector, animation.press);
			// A drawing in the sky lies under the panel's empty space and answers by its place, so the press goes to a point.
			const point = await tab.js(`(() => {
				const pressed = document.querySelector(${JSON.stringify(animation.press)});
				pressed?.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
				const box = pressed?.getBoundingClientRect();
				return box?.width ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
			})()`);
			assert.ok(point, `nothing to press: ${animation.press}`);
			await tab.restartAnimations();
			await tab.page.evaluate(watchSubject, selector);
			await dispatchMousePress(tab, point);

			await tab.page.waitForFunction(() => window.subjectMoved, undefined, {
				timeout: MOTION_STARTS_WITHIN_MS,
			});
			assert.ok(
				await tab.page.evaluate(() => window.subjectMoved),
				animation.plays,
			);
		} else assert.notEqual((await waitForMotion(tab)).length, 0);
		assert.deepEqual(tab.errors(), []);
	});
};

for (const site of listTitledSites()) {
	const { states, animations = [] } = registry(site);
	const { b: build } = roots(site, [], { comparison: false });
	const titled = {
		site,
		build,
		states: states.filter(({ choice }) => choice),
	};
	registerOpeningCase(titled);
	registerStateCase({ ...titled, view: DESKTOP, device: "@desktop" });
	registerStateCase({ ...titled, view: PHONE, device: "@phone" });
	for (const animation of animations)
		registerAnimationCase({ site, build, animation });
}

test("offline, the menu opens a page and follows the family bar to another site @desktop", async ({
	page,
}) => {
	const address = new URL("http://localhost/design-system/");
	const menu = renderMenuPage(listTitledSites().map(readSiteMenu));
	const failures = [];
	await page.route("**/*", async (route) => {
		const url = new URL(route.request().url());
		if (
			url.origin !== address.origin ||
			!url.pathname.startsWith(address.pathname)
		) {
			failures.push(url.href);
			await route.abort();
		} else if (url.pathname === address.pathname)
			await route.fulfill({ contentType: "text/html", body: menu });
		else {
			const path = url.pathname.slice(address.pathname.length);
			await route.fulfill({ path: join(ROOT, "dist", path) });
		}
	});
	await page.context().setOffline(true);
	await page.goto(address.href);
	await page.locator('[data-part="site"][data-value="cloudforest"]').click();
	await page
		.locator(
			'.panel:not([hidden]) [data-group="main-page"][data-value="overview"]',
		)
		.click();
	const picture = page.frameLocator("#frame-room iframe:only-child");
	await picture
		.locator(".game-open[data-game]")
		.first()
		.waitFor({ state: "visible" });
	await picture.locator('.fam-item[href*="cloudballoon/"]').click();
	await picture
		.locator("#home button[data-area]")
		.first()
		.waitFor({ state: "visible" });
	await page
		.locator(
			'.panel:not([hidden]) [data-group="main-page"][data-value="about"]',
		)
		.click();
	await picture.locator("#dialog-about[open]").waitFor({ state: "visible" });
	const selected = new URL(page.url()).searchParams;
	assert.equal(selected.get("site"), "cloudballoon");
	assert.equal(selected.get("group"), "main-page");
	assert.equal(selected.get("choice"), "about");
	assert.ok(await picture.locator("#dialog-about[open]").isVisible());
	assert.ok(await picture.locator("#dialog-about[open]").innerText());
	const first = await page.locator("#frame-room iframe").elementHandle();
	assert.ok(first);
	await page.getByRole("button", { name: "Open again" }).click();
	await first.waitForElementState("hidden");
	await picture.locator("#dialog-about[open]").waitFor({ state: "visible" });
	assert.ok(await picture.locator("#dialog-about[open]").isVisible());
	assert.deepEqual(failures, []);
});
