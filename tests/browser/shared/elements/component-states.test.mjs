// Browser assertions for the family components before individual products adopt them.
import {
	buildFootPresentation,
	renderFoot,
	renderFootScene,
} from "../../../../src/shared/build/foot.mjs";
import { buildAnswerSourceLinks } from "../../../../src/shared/sources/source-policy.mjs";
import { FAMILY_FOLDER } from "../../../../src/sites.mjs";

import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { PAGE_ASSETS } from "../../../../scripts/build/render-pages/settings.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test, usingBrowser } from "../support/register-case.mjs";
import { renderAboutBody } from "../../../../src/shared/windows/render-about-body.mjs";
import {
	renderConfirmationSheet,
	renderReadingSheet,
} from "../../../../src/shared/windows/sheet.mjs";
import { renderSourceLinks } from "../../../../src/shared/sources/source-links.mjs";
import { formatHtmlText } from "../../../../src/shared/markup/escape.mjs";
import { addressPage } from "../support/addresses/page.mjs";
import { reachedState } from "../support/addresses/registered.mjs";
import { browser } from "../support/browser-session.mjs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { registerFamilyComponentStateCases } from "./register-family-component-state-cases.mjs";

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

const SITE = new URL("../../../../", import.meta.url);

const FAMILY_SOURCE_PATH = new URL(`${FAMILY_FOLDER}/`, SITE);

const LONG_ABOUT_PARAGRAPHS = 28;

const read = (name) =>
	readFileSync(resolveSourceUrl(new URL(name, FAMILY_SOURCE_PATH)), "utf8");

const built = (product, name) => new URL(`dist/${product}/${name}`, SITE);

const json = (name) => readSourceRecord(read(name));

const words = Object.fromEntries(
	["about", "bar", "common", "masthead", "source"].map((name) => [
		name,
		json(`locales/${name === "common" ? "control" : name}.mjs`),
	]),
);

const word = (key) =>
	key.split(".").reduce((value, part) => value[part], words);

const label = (key) => formatHtmlText(word(key));

const evidence = { word, escape: formatHtmlText };

const awsPage = {
	address: "https://docs.aws.amazon.com/storage/index.html",
	name: "Storage guide",
};

const STORAGE_HEADINGS = [
	["storage/amazon-s3/index.html", "Amazon Elastic File System"],
	["storage/amazon-efs/index.html", "Amazon Simple Storage Service"],
];

const fixture = (product, styles, script) => {
	const sheets = [styles];
	const footer = renderFoot({
		presentation: buildFootPresentation({
			templatePath: PAGE_ASSETS.foot,
			page: "cloudsoup/index.html",
			links: [{ href: "https://elsewhere.example/", word: "An outside guide" }],
		}),
		aboutWords: words.about,
		recordWord: () => undefined,
		scene: renderFootScene(""),
		newTab: word("common.newTab"),
	});
	const cards = [
		{
			address: "../cloudsoup/storage/index.html",
			name: "Simple Storage Service",
		},
		{ address: "../cloudsoup/backup/index.html", name: "Cloud Backup" },
	];
	const sources = renderSourceLinks({
		sources: buildAnswerSourceLinks({
			cards,
			awsPage,
			migrationGuide: { address: "/guide.html", name: "Migration" },
		}),
		...evidence,
	});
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
  #primary > span { transition: none; }
  #primary { --button-shadow-x: ${SHADOW_X}px; --button-shadow-depth: ${SHADOW_DEPTH}px; }
</style><body><nav class="fam"><ul><li><a class="fam-item" href="#main"><span class="fam-name">Cloud</span></a></li></ul></nav>
<main id="main">
<button id="reading-trigger" type="button">Read About</button>
<button id="primary" class="action-button" type="button"><span>Primary action</span></button>
<button id="disabled" class="action-button quiet-button" type="button" disabled><span>Unavailable</span></button>
${sources}
</main>${about}${confirm}${footer}
<script>${script}</script></body></html>`;
};

const forceState = async (page, selector, states) => {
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
};

const measureControl = (selector) => {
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
};

const measureWindow = (id) => {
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
};

test.describe("family component browser states", () => {
	registerFamilyComponentStateCases({
		port: PORT,
		measureControl,
		fixture,
		views: VIEWS,
		settle: SETTLE,
		narrowBar: NARROW_BAR,
		wideBar: WIDE_BAR,
		measureWindow,
		readingCap: READING_CAP,
		confirmationCap: CONFIRMATION_CAP,
		readingMeasure: READING_MEASURE,
		rgbChannels: RGB_CHANNELS,
		hexRadix: HEX_RADIX,
		contrastAa: CONTRAST_AA,
		tapTarget: TAP_TARGET,
		forceState,
		hoverLift: HOVER_LIFT,
		shadowX: SHADOW_X,
		shadowDepth: SHADOW_DEPTH,
		sourceMarkTarget: SOURCE_MARK_TARGET,
		built,
		roundRadius: ROUND_RADIUS,
	});
});

test.describe("Storage card address identity", () => {
	test(
		"refuses exchanged Storage card headings at the phone and desktop widths",
		usingBrowser(async (context) => {
			const tab = await browser(PORT, { steady: true, watchConsole: true });
			const page = addressPage(tab);
			try {
				for (const [width, height] of [VIEWS[0], VIEWS.at(-1)]) {
					const mobile = width === VIEWS[0][0];
					await page.setViewport({ width, height, mobile });
					for (const [card, otherName] of STORAGE_HEADINGS)
						await context.test(`${card} at ${width}`, async () => {
							const product = "cloudsoup";
							const address = `${product}/${card}`;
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
		}),
	);
});
