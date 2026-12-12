// Browser assertions for the family components before individual products adopt them.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, it } from "node:test";
import { calculateContrastRatio as ratio } from "../../scripts/build/palette-contrast.mjs";
import { bindReadingSheet } from "../../src/shared/interaction/reading-sheet.mjs";
import { renderAboutBody } from "../../src/shared/views/windows/about.mjs";
import {
	renderConfirmationSheet,
	renderReadingSheet,
} from "../../src/shared/views/windows/sheet.mjs";
import {
	renderSectionSources,
	renderSourceLinks,
} from "../../src/shared/views/sources/source-links.mjs";
import { foot, sceneOf } from "../../scripts/build/foot.mjs";
import { escapeHtml } from "../../src/shared/lib/escape.mjs";
import { PUBLIC_PRODUCTS } from "../../scripts/build/places.mjs";
import { addressPage } from "../addresses/page.mjs";
import { reachedState } from "../addresses/registered.mjs";
import { browser, sleep } from "../lib/browser.mjs";
import { copySourceFiles } from "../unit/checks/tree.mjs";
import { copySourceFolder, resolveSourceUrl } from "../lib/roots.mjs";

const PORT = Number(process.env.LOOK_BROWSER_PORT ?? 9728);
const SETTLE = 150;
const READING_CAP = 640,
	READING_MEASURE = 544,
	CONFIRMATION_CAP = 448,
	NARROW_BAR = 14,
	WIDE_BAR = 16;
const TAP_TARGET = 44,
	SOURCE_MARK_TARGET = 24,
	HOVER_LIFT = -4;
const SHADOW_X = 3,
	SHADOW_DEPTH = 7;
const ROUND_RADIUS = 999,
	CONTRAST_AA = 4.5,
	RGB_CHANNELS = 3,
	HEX_RADIX = 16;
const VIEWS = [
	[360, 740],
	[768, 1024],
	[1280, 720],
	[1440, 900],
];
const SITE = new URL("../../", import.meta.url);
const CROSS_PRODUCT_ROOT = new URL("src/shared/", SITE);
const LONG_ABOUT_PARAGRAPHS = 28;
const OPTIONAL_STYLES = [
	"src/shared/tokens/scale.tokens.json",
	"src/shared/tokens/palettes.tokens.json",
	"src/shared/tokens/components.tokens.json",
	"src/shared/styles/surfaces.css",
	"src/shared/views/navigation/site-bar.css",
	"src/shared/views/controls/button.css",
	"src/shared/views/motion.css",
	"src/shared/tokens/interaction.tokens.json",
	"src/shared/views/windows/sheet-shapes.css",
	"src/shared/views/sources/source-links.css",
	"src/shared/views/navigation/foot.css",
];
const read = (name) =>
	readFileSync(resolveSourceUrl(new URL(name, CROSS_PRODUCT_ROOT)), "utf8");
const built = (product, name) => new URL(`dist/${product}/${name}`, SITE);
const json = (name) => JSON.parse(read(name));
const words = Object.fromEntries(
	["about", "bar", "common", "masthead", "source"].map((name) => [
		name,
		json("locales/" + (name === "common" ? "control" : name) + ".json"),
	]),
);
const word = (key) =>
	key.split(".").reduce((value, part) => value[part], words);
const label = (key) => escapeHtml(word(key));
const evidence = { word, escape: escapeHtml };
const awsPage = {
	address: "https://docs.aws.amazon.com/storage/index.html",
	name: "Storage guide",
};
const STORAGE_HEADINGS = [
	["storage/amazon-s3/index.html", "Amazon Elastic File System"],
	["storage/amazon-efs/index.html", "Amazon Simple Storage Service"],
];

function buildOptionalStyles(folder) {
	const scripts = join(folder, "scripts", "build");
	const app = join(folder, "src", "fixture");
	mkdirSync(scripts, { recursive: true });
	mkdirSync(app, { recursive: true });
	copySourceFolder(CROSS_PRODUCT_ROOT, join(folder, "src/shared"));
	const builder = join(scripts, "css.mjs");
	copyFileSync(new URL("scripts/build/css.mjs", SITE), builder);
	copyFileSync(
		new URL("scripts/build/bundle-settings.mjs", SITE),
		join(scripts, "bundle-settings.mjs"),
	);
	copySourceFiles(folder);
	symlinkSync(
		new URL("node_modules", SITE),
		join(folder, "node_modules"),
		"dir",
	);
	mkdirSync(join(app, "styles"), { recursive: true });
	writeFileSync(
		join(app, "styles/app.css"),
		OPTIONAL_STYLES.map(
			(file) => `@import "../../${file.slice("src/".length)}";`,
		).join("\n"),
	);
	writeFileSync(
		join(app, "pages/config.mjs"),
		JSON.stringify({
			styles: {
				out: "fixture/optional.css",
				layer: "cloud",
				entry: "src/fixture/styles/app.css",
			},
		}),
	);
	const result = spawnSync(process.execPath, [builder, "fixture"], {
		encoding: "utf8",
	});
	assert.equal(result.status, 0, result.stderr);
	return pathToFileURL(join(folder, "dist/fixture/optional.css")).href;
}

function fixture(product, styles) {
	const sheets = [styles];
	const footer = foot({
		page: "cloudsoup/index.html",
		ABOUT: words.about,
		used: new Set(),
		scene: sceneOf(""),
		newTab: label("common.newTab"),
		links: [{ href: "https://elsewhere.example/", word: "An outside guide" }],
	});
	const cards = [
		{
			address: "../cloudsoup/storage/index.html",
			name: "Simple Storage Service",
		},
		{ address: "../cloudsoup/backup/index.html", name: "Cloud Backup" },
	];
	const sources = renderSourceLinks({
		cards,
		awsPage,
		...evidence,
		migrationGuide: { address: "/guide.html", name: "Migration" },
	});
	const marks = renderSectionSources({ pages: [awsPage], ...evidence });
	const body = renderAboutBody({
		about: words.about,
		product,
		label,
		credits: "<p>Credit</p>".repeat(LONG_ABOUT_PARAGRAPHS),
		maker: "<p>Unknown Foundation</p>",
	});
	const about = renderReadingSheet({
		id: "reading",
		heading: label("about.foot.button"),
		close: label("common.close"),
		body,
		initiallyOpen: true,
	});
	const confirm = renderConfirmationSheet({
		id: "confirmation",
		question: "Clear saved answers?",
		consequence: "Answered cards become new again.",
		safe: { action: "keep", label: "Keep answers" },
		commit: { action: "clear", label: "Clear saved answers" },
	});
	return `<!doctype html><html lang="en" data-product="${product}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${sheets.map((href) => `<link rel="stylesheet" href="${href}">`).join("\n")}
<style>
  * { box-sizing: border-box; }
  body { margin: 0; }
  main { padding: var(--panel-padding); }
  .source-links { max-inline-size: 14rem; margin-block: var(--panel-padding); }
  #theme > span { transition: none; }
  #theme { --button-shadow-x: ${SHADOW_X}px; --button-shadow-depth: ${SHADOW_DEPTH}px; }
</style><body><nav class="fam"><ul><li><a class="fam-item" href="#main"><span class="fam-name">Cloud</span></a></li></ul></nav>
<main id="main">
<button id="reading-trigger" type="button">Read About</button>
<button id="theme" class="btn" type="button"><span>Primary action</span></button>
<button id="disabled" class="btn btn-quiet" type="button" disabled><span>Unavailable</span></button>
${sources}<div><h2>Storage</h2>${marks}</div>
</main>${about}${confirm}${footer}
<script>
  ${bindReadingSheet.toString()}
  bindReadingSheet({ dialog: document.querySelector('#reading'), trigger: document.querySelector('#reading-trigger') });
</script></body></html>`;
}

async function forceState(page, selector, states) {
	const { root } = await page.send("DOM.getDocument");
	const { nodeId } = await page.send("DOM.querySelector", {
		nodeId: root.nodeId,
		selector,
	});
	assert.ok(nodeId, selector);
	const response = await page.send("CSS.forcePseudoState", {
		nodeId,
		forcedPseudoClasses: states,
	});
	assert.equal(response.code, undefined, response.message);
}

function measureControl(selector) {
	const control = document.querySelector(selector);
	const face = control.matches("button") ? control.firstElementChild : control;
	const style = getComputedStyle(face);
	const transform = new DOMMatrixReadOnly(
		style.transform === "none" ? undefined : style.transform,
	);
	return {
		height: face.getBoundingClientRect().height,
		x: transform.m41,
		y: transform.m42,
		shadow: style.boxShadow,
		focus: getComputedStyle(control).outlineStyle,
		faceOutline: style.outlineStyle,
		radius: Number.parseFloat(style.borderTopLeftRadius),
	};
}

function measureWindow(id) {
	const sheet = document.getElementById(id);
	const alreadyOpen = sheet.open;
	if (!alreadyOpen) sheet.showModal();
	const { x, y, right, bottom, width } = sheet.getBoundingClientRect();
	const body = sheet.querySelector(".dialog-sheet-body");
	const result = {
		measure: body ? parseFloat(getComputedStyle(body).maxInlineSize) : null,
		bodyWidth: body?.getBoundingClientRect().width,
		inside: x >= 0 && y >= 0 && right <= innerWidth && bottom <= innerHeight,
		width,
		scrolls: (body ?? sheet).scrollHeight > (body ?? sheet).clientHeight,
		buttons: [...sheet.querySelectorAll("button")].map(
			(button) => button.dataset.do,
		),
		backdrop: getComputedStyle(sheet, "::backdrop").backgroundColor,
	};
	if (!alreadyOpen) sheet.close();
	return result;
}

describe("family component browser states", () => {
	it("fits both sheet shapes and draws rest, hover, focus and press across the family palettes", async (context) => {
		const folder = mkdtempSync(join(tmpdir(), "component-"));
		context.after(() => rmSync(folder, { recursive: true, force: true }));
		const styles = buildOptionalStyles(folder);
		const page = await browser(PORT);
		try {
			await page.send("DOM.enable");
			await page.send("CSS.enable");
			const control = (selector) =>
				page.js(`(${measureControl.toString()})(${JSON.stringify(selector)})`);
			for (const product of PUBLIC_PRODUCTS) {
				const address = join(folder, product + ".html");
				writeFileSync(address, fixture(product, styles));
				for (const [width, height] of VIEWS)
					await context.test(`${product} at ${width} × ${height}`, async () => {
						assert.ok(
							await page.load(pathToFileURL(address).href, {
								width,
								height,
								wait: SETTLE,
							}),
						);
						assert.equal(
							await page.js(
								'parseFloat(getComputedStyle(document.querySelector(".fam-name")).fontSize)',
							),
							width === VIEWS[0][0] ? NARROW_BAR : WIDE_BAR,
						);

						const marks =
							await page.js(`[...document.querySelectorAll('.ft a .ft-out')]
            .map(icon => ({ width: icon.getBoundingClientRect().width, height: icon.getBoundingClientRect().height }))`);
						assert.equal(marks.length, 2);
						assert.ok(marks[0].width > 0 && marks[0].height > 0);
						assert.deepEqual(
							marks[1],
							marks[0],
							"the added external link and the maker share the icon box",
						);

						assert.ok(
							await page.press('document.querySelector("#reading-trigger")'),
						);
						assert.equal(
							await page.js("document.activeElement.id"),
							"reading-heading",
						);
						const reading = await page.js(
							`(${measureWindow.toString()})('reading')`,
						);
						await page.key("Escape");
						await sleep(SETTLE);
						assert.equal(
							await page.js("document.activeElement.id"),
							"reading-trigger",
						);
						assert.equal(
							await page.js('document.querySelector("#reading").open'),
							false,
						);
						const confirmation = await page.js(
							`(${measureWindow.toString()})('confirmation')`,
						);
						assert.ok(reading.inside && confirmation.inside);
						assert.ok(
							reading.width <= READING_CAP &&
								confirmation.width <= CONFIRMATION_CAP,
						);
						assert.equal(reading.measure, READING_MEASURE);
						assert.ok(reading.bodyWidth <= READING_MEASURE);
						assert.ok(reading.scrolls);
						assert.deepEqual(reading.buttons, ["close"]);
						assert.deepEqual(confirmation.buttons, ["keep", "clear"]);
						assert.equal(reading.backdrop, confirmation.backdrop);
						assert.notEqual(reading.backdrop, "rgba(0, 0, 0, 0)");
						if (product === "cloudsunset" || product === "cloudforest") {
							const colours = await page.js(`(() => {
              const style = getComputedStyle(document.querySelector('.source-link'));
              return [style.color, style.backgroundColor];
            })()`);
							const hex = (css) =>
								"#" +
								css
									.match(/\d+/g)
									.slice(0, RGB_CHANNELS)
									.map((channel) =>
										Number(channel).toString(HEX_RADIX).padStart(2, "0"),
									)
									.join("");
							assert.ok(ratio(...colours.map(hex)) >= CONTRAST_AA);
						}

						assert.ok((await control("#theme")).height >= TAP_TARGET);
						assert.equal((await control("#theme")).y, 0);
						await forceState(page, "#theme", ["hover"]);
						assert.equal((await control("#theme")).y, HOVER_LIFT);
						await forceState(page, "#theme", ["focus-visible"]);
						assert.equal((await control("#theme")).focus, "solid");
						await forceState(page, "#theme", ["active"]);
						const pressed = await control("#theme");
						assert.deepEqual([pressed.x, pressed.y], [SHADOW_X, SHADOW_DEPTH]);
						assert.equal((await control("#disabled")).faceOutline, "solid");

						const chip = ".source-link";
						assert.ok(
							await page.js(
								'new Set([...document.querySelectorAll(".source-link")].map(link => link.offsetTop)).size > 1',
							),
						);
						assert.ok(
							(await control(chip)).height >= SOURCE_MARK_TARGET &&
								(await control(chip)).height < TAP_TARGET,
							"a source link is a chip, smaller than a button",
						);
						assert.ok(
							(await control(".section-source")).height >= SOURCE_MARK_TARGET,
						);
						for (const selector of [chip, ".section-source"]) {
							const rest = await control(selector);
							assert.ok(rest.radius > 0 && rest.radius < rest.height / 2);
							await forceState(page, selector, ["hover"]);
							const hover = await control(selector);
							assert.notEqual(hover.shadow, rest.shadow);
							await forceState(page, selector, ["active"]);
							assert.notEqual((await control(selector)).shadow, hover.shadow);
							await forceState(page, selector, ["focus-visible"]);
							assert.equal((await control(selector)).focus, "solid");
						}
						await page.send("Emulation.setEmulatedMedia", {
							features: [{ name: "forced-colors", value: "active" }],
						});
						try {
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
									forced.height < forced.lines * TAP_TARGET,
							);
							await forceState(page, chip, ["hover"]);
							assert.equal((await control(chip)).focus, "solid");
							await forceState(page, chip, ["active"]);
							assert.equal((await control(chip)).focus, "solid");
						} finally {
							await page.send("Emulation.setEmulatedMedia", {
								features: [{ name: "prefers-color-scheme", value: "light" }],
							});
						}
						assert.deepEqual(page.errors(), []);
					});
			}
		} finally {
			await page.close();
		}
	});
	it("keeps the built Soup control radii and the built Sunset reading and keyboard routes", async (context) => {
		const folder = mkdtempSync(join(tmpdir(), "cross-product-built-pages-"));
		context.after(() => rmSync(folder, { recursive: true, force: true }));
		const page = await browser(PORT);
		const [width, height] = VIEWS[0];
		const view = { width, height, wait: SETTLE };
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
				ROUND_RADIUS,
			);
			assert.ok(await page.press('document.querySelector("#search-open")'));
			await page.act({ input: "#find", value: '"storage"' }, SETTLE);
			const roundFace = [ROUND_RADIUS, ROUND_RADIUS, ROUND_RADIUS];
			assert.equal(
				await page.js(
					'parseFloat(getComputedStyle(document.querySelector("#find-clear")).borderTopLeftRadius)',
				),
				ROUND_RADIUS,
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
			await sleep(SETTLE);
			assert.equal(
				await page.js('document.querySelector("#about").open'),
				false,
			);
			assert.ok(await page.js('document.activeElement.matches(".about-open")'));
			assert.deepEqual(page.errors(), []);
		} finally {
			await page.close();
		}
	});
});

describe("Storage card address identity", () => {
	it("N116 refuses exchanged Storage card headings at the phone and desktop widths", async (context) => {
		const tab = await browser(PORT, { steady: true, watchConsole: true });
		const page = addressPage(tab);
		try {
			for (const [width, height] of [VIEWS[0], VIEWS.at(-1)]) {
				const mobile = width === VIEWS[0][0];
				await page.setViewport({ width, height, mobile });
				for (const [card, otherName] of STORAGE_HEADINGS)
					await context.test(card + " at " + width, async () => {
						const product = "cloudsoup";
						const address = product + "/" + card;
						await page.open(built(product, card).href);
						await page.until(
							reachedState,
							"The original card should be ready",
							product,
							address,
							mobile,
						);
						await page.read((name) => {
							for (const lettering of document.querySelectorAll(
								"main h1 > [data-field]",
							))
								lettering.textContent = name;
						}, otherName);
						assert.equal(
							await page.read(reachedState, product, address, mobile),
							false,
							"The exchanged heading must fail with the original card markers",
						);
						page.clean();
					});
			}
		} finally {
			await tab.close();
		}
	});
});
