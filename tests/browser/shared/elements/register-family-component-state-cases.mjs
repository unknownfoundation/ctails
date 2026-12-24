import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test, usingBrowser } from "../support/register-case.mjs";
import { calculateContrastRatio as ratio } from "../../../../scripts/build/stylesheets/calculate-contrast-ratio.mjs";
import { buildBrowserBundle } from "../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import { listProductsInBarOrder } from "../../../../src/shared/build/places.mjs";
import { browser, sleep } from "../support/browser-session.mjs";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { buildOptionalStyles } from "../support/look/build-optional-styles.mjs";

const checkColours = async ({
	page,
	caseRgbChannels,
	caseHexRadix,
	caseContrastAa,
}) => {
	const colours = await page.js(`(() => {
              const style = getComputedStyle(document.querySelector('.source-link'));
              return [style.color, style.backgroundColor];
            })()`);
	const hex = (css) =>
		"#" +
		css
			.match(/\d+/g)
			.slice(0, caseRgbChannels)
			.map((channel) => Number(channel).toString(caseHexRadix).padStart(2, "0"))
			.join("");
	assert.ok(ratio(...colours.map(hex)) >= caseContrastAa);
};

const checkRest = async ({ control, selector, forceState, page }) => {
	const rest = await control(selector);
	assert.ok(rest.radius > 0 && rest.radius < rest.height / 2);
	await forceState(page, selector, ["hover"]);
	const hover = await control(selector);
	assert.notEqual(hover.shadow, rest.shadow);
	await forceState(page, selector, ["active"]);
	assert.notEqual((await control(selector)).shadow, hover.shadow);
	await forceState(page, selector, ["focus-visible"]);
	assert.equal((await control(selector)).focus, "solid");
};

const checkForced = async ({
	page,
	caseTapTarget,
	forceState,
	chip,
	control,
}) => {
	const forced = await page.js(`(() => {
              const chip = document.querySelector('.source-link');
              const style = getComputedStyle(chip);
              const range = document.createRange();
              range.selectNodeContents(chip.querySelector('span'));
              const lines = new Set([...range.getClientRects()].filter(box => box.height && box.width).map(box => box.top));
              return { border: style.borderTopStyle, width: parseFloat(style.borderTopWidth), height: chip.getBoundingClientRect().height,
                lines: lines.size };
            })()`);
	assert.equal(forced.border, "solid");
	assert.ok(
		forced.width > 0 &&
			forced.lines > 0 &&
			forced.height < forced.lines * caseTapTarget,
	);
	await forceState(page, chip, ["hover"]);
	assert.equal((await control(chip)).focus, "solid");
	await forceState(page, chip, ["active"]);
	assert.equal((await control(chip)).focus, "solid");
};

const registerKeepsBuiltSoupControlRadiiCases = ({
	casePort,
	caseViews,
	caseSettle,
	built,
	caseRoundRadius,
}) => {
	test(
		"keeps the built Soup control radii and the built Sunset reading and keyboard routes",
		usingBrowser(async (context) => {
			const folder = buildTestScratch("cross-product-built-pages-");
			context.after(() => rmSync(folder, { recursive: true, force: true }));
			const page = await browser(casePort);
			const [width, height] = caseViews[0];
			const view = { width, height, wait: caseSettle };
			try {
				const soup = built(
					"cloudsoup",
					"networking/elastic-load-balancing/index.html",
				);
				assert.ok(await page.load(soup.href, view));
				assert.equal(
					await page.js(
						'parseFloat(getComputedStyle(document.querySelector("#search-open")).borderTopLeftRadius)',
					),
					caseRoundRadius,
				);
				assert.ok(await page.press('document.querySelector("#search-open")'));
				await page.act({ input: "#find", value: '"storage"' }, caseSettle);
				const roundFace = [caseRoundRadius, caseRoundRadius, caseRoundRadius];
				assert.equal(
					await page.js(
						'parseFloat(getComputedStyle(document.querySelector("#find-clear")).borderTopLeftRadius)',
					),
					caseRoundRadius,
				);
				assert.deepEqual(
					await page.js(`(() => {
        const control = document.querySelector('#search-close');
        return [getComputedStyle(control), getComputedStyle(control, '::before'),
          getComputedStyle(control.firstElementChild)].map(style => parseFloat(style.borderTopLeftRadius));
      })()`),
					roundFace,
				);
				await page.key("Escape");
				assert.equal(await page.js("document.activeElement.id"), "search-open");

				const sunset = built("cloudsunset", "index.html");
				const noScript = join(folder, "sunset.html");
				const html = readFileSync(sunset, "utf8").replace(
					"<head>",
					`<head>
        <meta http-equiv="Content-Security-Policy" content="script-src 'none'"><base href="${sunset.href}">`,
				);
				writeFileSync(noScript, html);
				assert.ok(await page.load(pathToFileURL(noScript).href, view));
				assert.ok(
					await page.js(`(() => {
        const about = document.querySelector('#about');
        const facts = about.querySelector('[data-part="facts"]');
        return about.open && !about.matches(':modal') && facts.getBoundingClientRect().height > 0;
      })()`),
				);

				assert.ok(await page.load(sunset.href, view));
				assert.ok(await page.press('document.querySelector(".about-open")'));
				assert.ok(
					await page.js(
						'document.activeElement.id === document.querySelector("#about").getAttribute("aria-labelledby")',
					),
				);
				await page.key("Escape");
				await sleep(caseSettle);
				assert.equal(
					await page.js('document.querySelector("#about").open'),
					false,
				);
				assert.ok(
					await page.js('document.activeElement.matches(".about-open")'),
				);
				assert.deepEqual(page.errors(), []);
			} finally {
				await page.close();
			}
		}),
	);
};

const checkLoadedFamilyPalette = async ({
	page,
	address,
	width,
	height,
	caseSettle,
	caseViews,
	caseNarrowBar,
	caseWideBar,
}) => {
	assert.ok(
		await page.load(pathToFileURL(address).href, {
			width,
			height,
			wait: caseSettle,
		}),
	);
	assert.equal(
		await page.js(
			'parseFloat(getComputedStyle(document.querySelector(".fam-name")).fontSize)',
		),
		width === caseViews[0][0] ? caseNarrowBar : caseWideBar,
	);
};

const checkFamilyWindows = async ({
	page,
	measureWindow,
	caseSettle,
	caseReadingCap,
	caseConfirmationCap,
	caseReadingMeasure,
}) => {
	const marks =
		await page.js(`[...document.querySelectorAll('.foot a .foot-out')]
            .map(icon => ({ width: icon.getBoundingClientRect().width, height: icon.getBoundingClientRect().height }))`);
	assert.equal(marks.length, 2);
	assert.ok(marks[0].width > 0 && marks[0].height > 0);
	assert.deepEqual(
		marks[1],
		marks[0],
		"the added external link and the maker share the icon box",
	);

	assert.ok(await page.press('document.querySelector("#reading-trigger")'));
	assert.equal(await page.js("document.activeElement.id"), "reading-heading");
	const reading = await page.js(`(${measureWindow.toString()})('reading')`);
	await page.key("Escape");
	await sleep(caseSettle);
	assert.equal(await page.js("document.activeElement.id"), "reading-trigger");
	assert.equal(await page.js('document.querySelector("#reading").open'), false);
	const confirmation = await page.js(
		`(${measureWindow.toString()})('confirmation')`,
	);
	assert.ok(reading.inside && confirmation.inside);
	assert.ok(
		reading.width <= caseReadingCap &&
			confirmation.width <= caseConfirmationCap,
	);
	assert.equal(reading.measure, caseReadingMeasure);
	assert.ok(reading.bodyWidth <= caseReadingMeasure);
	assert.ok(reading.scrolls);
	assert.deepEqual(reading.buttons, ["close"]);
	assert.deepEqual(confirmation.buttons, ["keep", "clear"]);
	assert.equal(reading.backdrop, confirmation.backdrop);
	assert.notEqual(reading.backdrop, "rgba(0, 0, 0, 0)");
};

export const registerFamilyComponentStateCases = ({
	port: casePort,
	measureControl,
	fixture,
	views: caseViews,
	settle: caseSettle,
	narrowBar: caseNarrowBar,
	wideBar: caseWideBar,
	measureWindow,
	readingCap: caseReadingCap,
	confirmationCap: caseConfirmationCap,
	readingMeasure: caseReadingMeasure,
	rgbChannels: caseRgbChannels,
	hexRadix: caseHexRadix,
	contrastAa: caseContrastAa,
	tapTarget: caseTapTarget,
	forceState,
	hoverLift: caseHoverLift,
	shadowX: caseShadowX,
	shadowDepth: caseShadowDepth,
	sourceMarkTarget: caseSourceMarkTarget,
	built,
	roundRadius: caseRoundRadius,
}) => {
	test(
		"fits both sheet shapes and draws rest, hover, focus and press across the family palettes",
		usingBrowser(async (context) => {
			const folder = buildTestScratch("component-");
			context.after(() => rmSync(folder, { recursive: true, force: true }));
			const styles = buildOptionalStyles(folder);
			const { text: script } = buildBrowserBundle(
				ROOT,
				{
					output: "component-states.js",
					contents: `import { bindReadingSheet } from "./src/shared/windows/bind-reading-sheet.mjs";
					bindReadingSheet({ dialog: document.querySelector("#reading"), trigger: document.querySelector("#reading-trigger") });`,
				},
				BUNDLE_SETTINGS,
			);
			const page = await browser(casePort);
			try {
				await page.send("DOM.enable");
				await page.send("CSS.enable");
				const control = (selector) =>
					page.js(
						`(${measureControl.toString()})(${JSON.stringify(selector)})`,
					);
				for (const product of listProductsInBarOrder()) {
					const address = join(folder, `${product}.html`);
					writeFileSync(address, fixture(product, styles, script));
					for (const [width, height] of caseViews)
						await context.test(
							`${product} at ${width} × ${height}`,
							async () => {
								await checkLoadedFamilyPalette({
									page,
									address,
									width,
									height,
									caseSettle,
									caseViews,
									caseNarrowBar,
									caseWideBar,
								});
								await checkFamilyWindows({
									page,
									measureWindow,
									caseSettle,
									caseReadingCap,
									caseConfirmationCap,
									caseReadingMeasure,
								});
								if (product === "cloudsunset" || product === "cloudforest") {
									await checkColours({
										page,
										caseRgbChannels,
										caseHexRadix,
										caseContrastAa,
									});
								}

								assert.ok((await control("#primary")).height >= caseTapTarget);
								assert.equal((await control("#primary")).y, 0);
								await forceState(page, "#primary", ["hover"]);
								assert.equal((await control("#primary")).y, caseHoverLift);
								await forceState(page, "#primary", ["focus-visible"]);
								assert.equal((await control("#primary")).focus, "solid");
								await forceState(page, "#primary", ["active"]);
								const pressed = await control("#primary");
								assert.deepEqual(
									[pressed.x, pressed.y],
									[caseShadowX, caseShadowDepth],
								);
								assert.equal((await control("#disabled")).faceOutline, "solid");

								const chip = ".source-link";
								assert.ok(
									await page.js(
										'new Set([...document.querySelectorAll(".source-link")].map(link => link.offsetTop)).size > 1',
									),
								);
								assert.ok(
									(await control(chip)).height >= caseSourceMarkTarget &&
										(await control(chip)).height < caseTapTarget,
									"a source link is a chip, smaller than a button",
								);
								assert.ok(
									(await control(".section-source")).height >=
										caseSourceMarkTarget,
								);
								for (const selector of [chip, ".section-source"]) {
									await checkRest({ control, selector, forceState, page });
								}
								await page.send("Emulation.setEmulatedMedia", {
									features: [{ name: "forced-colors", value: "active" }],
								});
								try {
									await checkForced({
										page,
										caseTapTarget,
										forceState,
										chip,
										control,
									});
								} finally {
									await page.send("Emulation.setEmulatedMedia", {
										features: [],
									});
								}
								assert.deepEqual(page.errors(), []);
							},
						);
				}
			} finally {
				await page.close();
			}
		}),
	);
	registerKeepsBuiltSoupControlRadiiCases({
		casePort,
		caseViews,
		caseSettle,
		built,
		caseRoundRadius,
	});
};
