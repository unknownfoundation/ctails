// The shared project name, natural button sizing and grouped links in each product’s About.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "../support/register-case.mjs";
import { loadPreviewPage } from "../support/load-preview-page.mjs";
import { viewsOf } from "../support/browser-session.mjs";

const registerFmF01Cases = () => {
	test.beforeAll(async () => {
		page = await loadPreviewPage(process.env.LOOK_BROWSER_PORT);
	});
	test.afterAll(async () => {
		await page?.close();
	});

	remark("FM.F01", "names the project in the bar and About", async () => {
		assert.deepEqual(
			await read(() => [
				document.querySelector(".fam-title")?.textContent.trim(),
				document.querySelector("dialog[open] h2")?.textContent.trim(),
				document
					.querySelector("dialog[open] .about-sheet-body > p")
					?.textContent.trim(),
			]),
			["CTales", "CTales", "Once upon a cloud..."],
		);
	});
	remark(
		"I5",
		"shows the package version in the foot as v and its number, and not in About",
		async () => {
			const reading = await read(() => {
				const body = document.querySelector("dialog[open] .about-sheet-body");
				const line = document.querySelector(".foot .foot-version");
				return {
					about: /\d+\.\d+\.\d+/.test(body.textContent),
					text: line.textContent.trim(),
					label: line.dataset.label,
					visible: line.checkVisibility(),
				};
			});
			assert.deepEqual(reading, {
				about: false,
				text: `v${version}`,
				label: "about.foot.version",
				visible: true,
			});
			const close =
				"document.querySelector('dialog[open] .dialog-sheet-actions > button')";
			assert.ok(await page.press(close));
			assert.equal(
				await page.js("Boolean(document.querySelector('dialog[open]'))"),
				false,
			);
		},
	);

	remark("FM.F02", "sizes the dialog action to its content", async () => {
		assert.equal(
			await read(() => {
				const button = document.querySelector(
					"dialog[open] .dialog-sheet-actions > button",
				);
				const face = button.firstElementChild,
					range = document.createRange(),
					style = getComputedStyle(face);
				range.selectNodeContents(face);
				const natural =
					range.getBoundingClientRect().width +
					parseFloat(style.paddingLeft) +
					parseFloat(style.paddingRight);
				return Math.abs(button.getBoundingClientRect().width - natural) <= 1;
			}),
			true,
		);
	});
	remark("FM.F03", "groups About links with one link style", async () => {
		assert.equal(
			await read(() => {
				const body = document.querySelector("dialog[open] .about-sheet-body");
				const links = [...body.querySelectorAll("a[href]")];
				return (
					links.length > 0 &&
					links.every(
						(link) =>
							link.closest("section[aria-labelledby]") &&
							getComputedStyle(link).display === "inline" &&
							getComputedStyle(link).textDecorationLine === "underline" &&
							getComputedStyle(link).backgroundColor === "rgba(0, 0, 0, 0)",
					) &&
					!body.querySelector("button,[role=button]")
				);
			}),
			true,
		);
	});
};

const registerRfCases = () => {
	remark("RF.03", "separates adjacent underlined About links", async () => {
		const credits = await read(() => {
			const body = document.querySelector("dialog[open] .about-sheet-body");
			const links = [...body.querySelectorAll("a[href]")];
			return {
				touching: links
					.filter((link) => link.nextSibling?.matches?.("a[href]"))
					.map((link) => link.textContent.trim()),
				underlines: links.map(
					(link) => getComputedStyle(link).textDecorationLine,
				),
				text: body.innerText,
			};
		});
		assert.deepEqual(
			credits.touching,
			[],
			"Adjacent links need a space between them",
		);
		assert.doesNotMatch(credits.text, ICONS_AWS_PATTERN);
		assert.ok(
			credits.underlines.length &&
				credits.underlines.every((line) => line === "underline"),
		);
	});

	const createKeepsPhoneBreakpointFitsBarCase =
		({ product }) =>
		async () => {
			for (const [, width, height] of BAR_VIEWS) {
				await page.load(new URL(`${product}/index.html`, build).href, {
					width,
					height,
					wait: SETTLE,
				});
				await page.settle();
				const bar = await read(() => {
					const nav = document.querySelector(".fam");
					const items = [...nav.querySelectorAll(".fam-item")];
					const rect = (element) => element.getBoundingClientRect().toJSON();
					return {
						layout: getComputedStyle(items[0]).flexDirection,
						bounds: rect(nav),
						plates: [
							...nav.querySelectorAll(".fam-project,.fam-item,.family-button"),
						]
							.filter((el) => el.checkVisibility())
							.map(rect),
						words: items.map((item) => [
							rect(item),
							rect(item.querySelector(".fam-word")),
						]),
					};
				});
				assert.equal(
					bar.layout,
					width <= PHONE_BAR_LIMIT ? "column" : "row",
					`${width} px bar layout`,
				);
				assert.ok(
					bar.plates.every(
						(plate, index) =>
							plate.left >= bar.bounds.left - EDGE_TOLERANCE &&
							plate.right <= bar.bounds.right + EDGE_TOLERANCE &&
							(!index ||
								plate.left >= bar.plates[index - 1].right - EDGE_TOLERANCE),
					),
					`${width} px plates ${JSON.stringify(bar.plates)}`,
				);
				assert.ok(
					bar.words.every(
						([plate, word]) =>
							word.left >= plate.left - EDGE_TOLERANCE &&
							word.right <= plate.right + EDGE_TOLERANCE,
					),
					`${width} px wordmarks fit their plates`,
				);
				assert.deepEqual(page.errors(), []);
			}
		};
	for (const product of products)
		test(
			`keeps the phone breakpoint and fits the bar on ${product}`,
			createKeepsPhoneBreakpointFitsBarCase({ product }),
		);
};

const ICONS_AWS_PATTERN = /IconsAWS/;

const VIEWS = viewsOf("360,1440");
const { version } = JSON.parse(
	readFileSync(new URL("../../../../package.json", import.meta.url), "utf8"),
);
const BAR_VIEWS = [
	["320", 320, 740],
	["640", 640, 740],
	["641", 641, 740],
	...viewsOf("768,1024"),
];
const PHONE_BAR_LIMIT = 640;
const EDGE_TOLERANCE = 1;
const SETTLE = 300;
const products = ["cloudsoup", "cloudballoon", "cloudforest", "cloudsunset"];
const build = process.env.FOREST_TEST_BUILD
	? pathToFileURL(`${process.env.FOREST_TEST_BUILD}/`)
	: new URL("../../../../dist/", import.meta.url);
let page;

const remark = (id, title, check) => {
	const createBarAboutProductWidthHeightCase =
		({ product, width, height }) =>
		async () => {
			const address = new URL(`${product}/index.html?dialog=about`, build);
			await page.load(address.href, { width, height, wait: SETTLE });
			await page.settle();
			const frames = process.env.FOREST_REMARK_FRAMES;
			if (frames)
				writeFileSync(
					join(frames, `${id}-${product}-${width}.png`),
					await page.captureFrame(),
				);
			await check();
			assert.deepEqual(page.errors(), []);
		};
	for (const product of products)
		for (const [, width, height] of VIEWS)
			test(
				`${title} on ${product} at ${width}`,
				createBarAboutProductWidthHeightCase({ product, width, height }),
			);
};

const read = (measure) => page.js(`(${measure})()`);

test.describe("The family bar and About", () => {
	registerFmF01Cases();

	registerRfCases();
});
