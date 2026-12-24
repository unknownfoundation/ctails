// The elements of the family on the catalogue (docs/ui/index.html): one load of the page for each width and mode serves
// every row. Each row is one test: the frame of each specimen (element and state, for each of the four sites) against the
// same specimen of the prepared reference, and the geometry judgement of each specimen's own page. The accessibility
// scan covers the document and its child frames in bounded groups. The loads are 360 normal, 1440 normal and 1440 forced colours.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { sameFramePixels } from "../../../../scripts/shared/testing/pixels.mjs";
import { judgeMeasure } from "../support/geometry/judge.mjs";
import { measurePage } from "../support/geometry/measure.mjs";
import { readFrameLayout } from "../support/frames/read-frame-layout.mjs";
import {
	assertScannedCatalogueFrames,
	catalogueFrameGroups,
} from "../support/look/catalogue-frame-groups.mjs";
import { PHONE_BELOW } from "../support/viewports.mjs";

const CATALOGUE = "docs/ui/index.html";
const HOST_VIEWPORT = { width: 1440, height: 900 };
const LOADS = [
	{ width: 360, mode: "normal" },
	{ width: 1440, mode: "normal" },
	{ width: 1440, mode: "forced-colours" },
];
const reference = process.env.REFERENCE_REVIEW ?? process.env.REFERENCE;
const catalogueMarkup = readFileSync(join(ROOT, CATALOGUE), "utf8");
const rows = [
	...catalogueMarkup.matchAll(
		/<tr class="element"><th colspan="5">([^<]*?)(?: ?<a|<\/th>)/g,
	),
].map((match) => match[1].trim());
const frameGroups = catalogueFrameGroups(catalogueMarkup);
const axeRequire = createRequire(import.meta.resolve("@axe-core/playwright"));
// AxeBuilder may swallow a child-frame error. Count only fulfilled runPartial calls.
const axeSource =
	axeRequire("axe-core").source +
	`
	;(() => {
		const run = window.axe.runPartial;
		window.axe.runPartial = async function (...args) {
			const result = await run.apply(this, args);
			window.__catalogueAxeScans = (window.__catalogueAxeScans || 0) + 1;
			return result;
		};
	})();`;

const deviceTag = (width) => (width < PHONE_BELOW ? "@phone" : "@desktop");
const frameSelector = (id) => `iframe[data-frame="${id}"]`;

const readLoadedCatalogueIds = async (page) => {
	const ids = await page
		.locator("iframe")
		.evaluateAll((frames) => frames.map((frame) => frame.dataset.frame));
	assert.equal(page.frames().length - 1, ids.length);
	return ids;
};

const readFrameScans = (page, ids) =>
	Promise.all(
		ids.map(async (id) => {
			const handle = await page.locator(frameSelector(id)).elementHandle();
			const frame = await handle.contentFrame();
			try {
				assert.ok(frame, `catalogue frame ${id} did not load`);
				return [
					id,
					await frame.evaluate(() => window.__catalogueAxeScans ?? 0),
				];
			} finally {
				await handle.dispose();
			}
		}),
	);

const attachAccessibilityScan = (testInfo, violations, frames) =>
	testInfo.attach("accessibility scan", {
		body: JSON.stringify({ frames, violations }, null, 2),
		contentType: "application/json",
	});

const openCatalogue = async (browser, root, { width, mode }) => {
	const context = await browser.newContext({
		viewport: HOST_VIEWPORT,
		...(mode === "forced-colours" ? { forcedColors: "active" } : {}),
	});
	const page = await context.newPage();
	await page.goto(pathToFileURL(join(root, CATALOGUE)).href);
	await page.selectOption("select[data-axis=width]", String(width));
	await page.selectOption("select[data-axis=mode]", mode);
	await page.evaluate(() => {
		for (const frame of document.querySelectorAll("iframe"))
			frame.loading = "eager";
	});
	for (const frame of page.frames()) await frame.waitForLoadState("load");
	return { context, page };
};

if (!reference)
	test("prepared review builds supply the catalogue frames", () => {
		assert.fail(
			"Set REFERENCE_REVIEW to the prepared reference for registered states and scenes",
		);
	});

for (const load of LOADS) {
	const label = `${load.width} ${load.mode}`;
	test.describe(`catalogue at ${label}`, () => {
		test.describe.configure({ mode: "default" });
		let candidate;
		let compared;
		test.beforeAll(async ({ browser }) => {
			candidate = await openCatalogue(browser, ROOT, load);
			if (reference && existsSync(join(reference, CATALOGUE)))
				compared = await openCatalogue(browser, reference, load);
		});
		test.afterAll(async () => {
			await candidate?.context.close();
			await compared?.context.close();
		});

		rows.forEach((row, index) => {
			test(`catalogue row ${row} at ${label} ${deviceTag(load.width)}`, async ({
				browserName: _browserName,
			}, testInfo) => {
				const failures = [];
				const specimens = candidate.page.locator(`iframe[data-row="${index}"]`);
				const count = await specimens.count();
				expect(count, `${row} has no specimen`).toBeGreaterThan(0);
				for (let at = 0; at < count; at++) {
					const specimen = specimens.nth(at);
					const title = await specimen.getAttribute("title");
					const frame = await (await specimen.elementHandle()).contentFrame();
					const { findings } = judgeMeasure({
						width: load.width,
						measure: await frame.evaluate(measurePage),
					});
					if (findings.length)
						failures.push(`${title}: ${findings.join("; ")}`);
					if (compared) {
						const referenceSpecimen = compared.page
							.locator(`iframe[data-row="${index}"]`)
							.nth(at);
						const referenceFrame = await (
							await referenceSpecimen.elementHandle()
						).contentFrame();
						const candidatePng = await specimen.screenshot();
						const referencePng = await referenceSpecimen.screenshot();
						const candidateLayout = await frame.evaluate(readFrameLayout);
						const referenceLayout =
							await referenceFrame.evaluate(readFrameLayout);
						if (
							!sameFramePixels(
								candidatePng,
								referencePng,
								isDeepStrictEqual(candidateLayout, referenceLayout),
							)
						) {
							await testInfo.attach(`${title} candidate`, {
								body: candidatePng,
								contentType: "image/png",
							});
							await testInfo.attach(`${title} reference`, {
								body: referencePng,
								contentType: "image/png",
							});
							await testInfo.attach(`${title} layouts`, {
								body: JSON.stringify({
									candidate: candidateLayout,
									reference: referenceLayout,
								}),
								contentType: "application/json",
							});
							failures.push(`${title}: differs from the reference`);
						}
					}
				}
				assert.deepEqual(failures, [], failures.join("\n"));
			});
		});

		test.describe(() => {
			test.describe.configure({ mode: "serial" });
			test(`catalogue accessibility scan at ${label} ${deviceTag(load.width)}`, async ({
				browserName: _browserName,
			}, testInfo) => {
				const page = candidate.page;
				const ids = await readLoadedCatalogueIds(page);
				assert.deepEqual(
					ids,
					frameGroups.flat(),
					"every loaded frame has a scan",
				);
				const { violations } = await new AxeBuilder({ page, axeSource })
					.options({ iframes: false })
					.analyze();
				assert.equal(await page.evaluate(() => window.__catalogueAxeScans), 1);
				await attachAccessibilityScan(testInfo, violations, []);
			});
			const createCatalogueAccessibilityScanFramesCase =
				({ ids }) =>
				async ({ browserName: _browserName }, testInfo) => {
					const page = candidate.page;
					const scan = new AxeBuilder({ page, axeSource });
					for (const id of ids) scan.include(frameSelector(id));
					const { violations } = await scan.analyze();
					const completed = await readFrameScans(page, ids);
					assertScannedCatalogueFrames(ids, completed);
					await attachAccessibilityScan(testInfo, violations, completed);
				};
			for (const ids of frameGroups) {
				test(
					`catalogue accessibility scan frames ${ids[0]}–${ids.at(-1)} at ${label} ${deviceTag(load.width)}`,
					createCatalogueAccessibilityScanFramesCase({ ids }),
				);
			}
			test(`catalogue accessibility scan coverage at ${label} ${deviceTag(load.width)}`, async ({
				browserName: _browserName,
			}, testInfo) => {
				const page = candidate.page;
				const ids = await readLoadedCatalogueIds(page);
				const completed = [];
				for (const group of frameGroups)
					completed.push(...(await readFrameScans(page, group)));
				assertScannedCatalogueFrames(ids, completed);
				await testInfo.attach("accessibility frame coverage", {
					body: JSON.stringify(completed),
					contentType: "application/json",
				});
			});
		});
	});
}
