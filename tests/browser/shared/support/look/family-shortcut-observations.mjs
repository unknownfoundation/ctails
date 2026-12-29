import assert from "node:assert/strict";
import { test } from "../register-case.mjs";
import { registerFamilyObservations } from "./family-observation-session.mjs";

const FOREST = "cloudforest";

export const registerFamilyKeys = (view, current, open) => {
	test(`Space presses an open reading window's action on all four sites at ${view.width}`, async () => {
		const { tab, page } = current();
		for (const [product, address, selector] of [
			["cloudsoup", "storage/index.html?dialog=about", "#about"],
			["cloudballoon", "index.html?screen=home&dialog=about", "#dialog-about"],
			[FOREST, "index.html?dialog=about", "#about"],
			["cloudsunset", "index.html?dialog=about", "#about"],
		]) {
			await open(product, address, view);
			assert.deepEqual(
				await page.read((targetSelector) => {
					const dialog = document.querySelector(targetSelector);
					const heading = document.getElementById(
						dialog.getAttribute("aria-labelledby"),
					);
					const style = getComputedStyle(heading);
					return {
						focused: document.activeElement === heading,
						outlined:
							style.outlineStyle !== "none" &&
							style.outlineStyle !== "hidden" &&
							parseFloat(style.outlineWidth) > 0,
						shadow: style.boxShadow,
					};
				}, selector),
				{ focused: true, outlined: false, shadow: "none" },
				`${product} About title`,
			);
			await tab.key(" ");
			await page.until(
				(targetSelector) => !document.querySelector(targetSelector).open,
				`${product} did not close its window`,
				selector,
			);
			await open(product, address, view);
			await tab.key("Escape");
			await page.until(
				(targetSelector) => !document.querySelector(targetSelector).open,
				`${product} did not close its window`,
				selector,
			);
		}
	});
	test(`Escape closes Balloon's return window at ${view.width}`, async () => {
		const { tab, page } = current();
		await open(
			"cloudballoon",
			"index.html?screen=question&pause=tab-hidden",
			view,
		);
		await tab.key("Escape");
		await page.until(
			() => !document.querySelector("#dialog-away").open,
			"Balloon stayed paused behind the return window",
		);
	});
	test(`Space advances Balloon after a right, wrong or timed-out answer at ${view.width}`, async () => {
		const { tab, page } = current();
		for (const state of ["right", "wrong", "time-up"]) {
			await open(
				"cloudballoon",
				`index.html?screen=question&state=${state}`,
				view,
			);
			await tab.key(" ");
			await page.until(
				() => document.querySelector(".world").dataset.state === "question",
				`The next question did not open after ${state}`,
			);
		}
	});
	test(`Enter wakes the owl and Space resumes the paused table at ${view.width}`, async () => {
		const { tab, page } = current();
		await open(
			FOREST,
			"index.html?screen=table&game=last-card&state=question&pause=pressed",
			view,
		);
		await tab.key("Enter");
		await page.until(() => {
			const art = document.querySelector('.pause-art[data-owl-mood="wake"]');
			return art?.querySelector(".pause-bubble").textContent.trim().length > 0;
		}, "The owl stayed asleep");
		assert.ok(
			await page.read(() => {
				const bubble = document.querySelector(
					'.pause-art[data-owl-mood="wake"] .pause-bubble',
				);
				const box = bubble.getBoundingClientRect();
				return (
					bubble.checkVisibility({
						visibilityProperty: true,
						opacityProperty: true,
					}) &&
					box.width > 0 &&
					box.height > 0
				);
			}),
			"The owl’s populated wake bubble is visible",
		);
		assert.equal(
			await tab.js("document.querySelector('#table').dataset.cover"),
			"paused",
		);
		await tab.key(" ");
		await page.until(
			() => !document.querySelector("#table").dataset.cover,
			"The table stayed paused",
		);
	});
};

export const registerFamilyShortcutObservations = () =>
	registerFamilyObservations(registerFamilyKeys);
