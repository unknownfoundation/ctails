// What the design system offers from a site's registry opens in the review build: each menu state and each animation.
import assert from "node:assert/strict";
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

const MOTION_READ_EVERY_MS = 50;

const isBlank = (picture, { width, height }) => {
	const points = [];
	for (let y = 0; y < height; y += SAMPLE_STEP_PX)
		for (let x = 0; x < width; x += SAMPLE_STEP_PX) points.push([x, y]);
	return new Set(pixelsAt(picture, points).map(String)).size === 1;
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

const registerStateCase = ({ site, build, states, view, device }) => {
	test(`every menu state of ${site} opens with a picture and no error at ${view.width} ${device}`, async () => {
		const { tab } = session;
		const faults = [];
		const stateByPicture = new Map();

		for (const state of states) {
			if (state.device === "mobile" && view !== PHONE) continue;
			const name = state.choice;
			if (!(await tab.load(build.url(state.page, state.state), view))) {
				faults.push(`${name}: did not open`);
				continue;
			}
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
				const name = state.choice;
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
					state.state === "?state=question&dialog=leave" &&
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
	test(`animation "${animation.choice}" of ${site} sets something moving at ${DESKTOP.width} @desktop`, async () => {
		const { tab } = session;
		assert.ok(
			await tab.load(build.url(animation.page, animation.state), DESKTOP),
		);
		if (animation.press) {
			// A drawing in the sky lies under the panel's empty space and answers by its place, so the press goes to a point.
			const point = await tab.js(`(() => {
				const pressed = document.querySelector(${JSON.stringify(animation.press)});
				pressed?.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
				const box = pressed?.getBoundingClientRect();
				return box?.width ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
			})()`);
			assert.ok(point, `nothing to press: ${animation.press}`);
			await tab.restartAnimations();
			await dispatchMousePress(tab, point);
		}

		const motion = await waitForMotion(tab);

		assert.notEqual(motion.length, 0);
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
