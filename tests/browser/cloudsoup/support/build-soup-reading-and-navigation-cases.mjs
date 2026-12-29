import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const buildEnterOpensFirstCardOrCases = ({
	page,
	url,
	caseStorage,
	tab,
	visit,
	s3,
}) => [
	{
		name: "Enter opens the first card or the Sunset entry",
		async run() {
			for (const [query, selector] of [
				["storage", "#results a.overview-service-link"],
				["amazon chime", '#no-cards a[href*="#amazon-chime"]'],
			]) {
				await page.open(
					url(`${caseStorage}?search=${encodeURIComponent(query)}`),
				);
				await page.until(
					(target) => document.querySelector(target),
					"The expected first result did not appear",
					selector,
				);
				await page.read((target) => {
					const link = document.querySelector(target);
					window.followed = false;
					link.addEventListener("click", (event) => {
						window.followed = true;
						event.preventDefault();
					});
					document.querySelector("#find").focus();
				}, selector);
				await tab.key("Enter");
				assert.equal(
					await page.read(() => window.followed),
					true,
					`Enter should open the first match for ${query}`,
				);
			}
		},
	},
	{
		name: "section links write fragments and unknown fragments stay",
		async run() {
			await visit(`${s3}#unknown-section`);
			assert.equal(await page.read(() => location.hash), "#unknown-section");
			const hash = await page.read(() => {
				const link = document.querySelector('.marks a[href^="#"]');
				link.click();
				return link.hash;
			});
			assert.equal(await page.read(() => location.hash), hash);
		},
	},
	{
		name: "the Soup bowl raises its abbreviations again when pressed",
		async run() {
			await visit("index.html");
			const letters = async () =>
				page.read(() =>
					[...document.querySelectorAll(".masthead-home .soup-bits b")].map(
						(bit) => ({
							name: bit.textContent,
							plays: bit
								.getAnimations()
								.some((animation) => animation.animationName === "soup-bit"),
						}),
					),
				);
			const expected = ["S3", "EBS", "EFS"].map((name) => ({
				name,
				plays: true,
			}));
			await page.until(() => {
				const names = [
					...document.querySelectorAll(".masthead-home .soup-bits b"),
				].map((bit) => bit.textContent);
				return names.length && names;
			}, "The bowl did not play at the end of the entrance");
			assert.deepEqual(await letters(), expected);
			await page.until(
				() => !document.querySelector(".soup-bits"),
				"The entrance letters did not sink back",
			);
			await page.pointer(".masthead-home .masthead-logo");
			assert.deepEqual(await letters(), expected);
			await page.until(
				() => !document.querySelector(".soup-bits"),
				"The pressed letters did not sink back",
			);
		},
	},
];

const buildEventsLeavingTabReturningLeaveCases = ({
	visit,
	s3,
	placeAtLink,
	page,
	standsAt,
	pressBack,
	assembled,
	ready,
}) => [
	{
		name: "The events of leaving a tab and returning to it leave the page where it was",
		async run() {
			await visit(s3);
			const placed = await placeAtLink();
			await page.read(() => {
				for (const [target, type] of [
					[document, "visibilitychange"],
					[window, "blur"],
					[window, "focus"],
					[window, "pageshow"],
					[window, "pagehide"],
				]) {
					target.dispatchEvent(new Event(type));
				}
			});
			await standsAt(
				placed,
				"The page moved when the reader left the tab and returned",
			);
		},
	},
	{
		name: "Back from a link followed inside Soup returns to the place the reader left",
		async run() {
			await visit(s3);
			const placed = await placeAtLink();
			await page.pointer("[data-leave-by]");
			await page.until(
				() =>
					!document.querySelector("[data-leave-by]") &&
					document.readyState === "complete",
				"The link did not open its page",
			);
			await pressBack();
			await page.until(
				() =>
					location.pathname.endsWith("/amazon-s3/index.html") &&
					document.readyState === "complete",
				"Back did not return to the card",
			);
			await standsAt(
				placed,
				"The card did not return to where the reader left it",
			);
		},
	},
	{
		name: "Back from a sibling product reached through the bar returns to the place the reader left",
		async run() {
			// Open the assembled siblings so the actual same-tab link has a working destination.
			await page.open(new URL(s3, pathToFileURL(`${assembled}/`)).href);
			await ready();
			const placed = await placeAtLink();
			const sibling = await page.read(() => {
				const link = document.querySelector('.fam-item[href*="cloudballoon"]');
				if (link.target && link.target !== "_self")
					throw new Error("The family link must keep this tab");
				setTimeout(() => link.click(), 0);
				return new URL(link.href).pathname;
			});
			await page.until(
				(path) =>
					location.pathname === path &&
					document.querySelector("#home")?.checkVisibility(),
				"The family link did not open the sibling product",
				sibling,
			);
			await pressBack();
			await page.until(
				() =>
					location.pathname.endsWith("/amazon-s3/index.html") &&
					document.readyState === "complete",
				"Back did not return to the card",
			);
			await standsAt(
				placed,
				"The card did not return to where the reader left it",
			);
		},
	},
];

export const buildSoupReadingAndNavigationCases = ({
	page,
	url,
	storage: caseStorage,
	tab,
	visit,
	s3: S3,
	placeAtLink,
	standsAt,
	pressBack,
	assembled,
	ready,
}) => [
	...buildEnterOpensFirstCardOrCases({
		page,
		url,
		caseStorage,
		tab,
		visit,
		s3: S3,
	}),
	...buildEventsLeavingTabReturningLeaveCases({
		visit,
		s3: S3,
		placeAtLink,
		page,
		standsAt,
		pressBack,
		assembled,
		ready,
	}),
];
