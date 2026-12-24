// The design system's specimen pages: one load of each page for each width and mode serves
// every row. Each row is one test: the frame of each specimen (element and state, for each of the four sites) against the
// same specimen of the prepared reference, and the geometry judgement of each specimen's own page. The accessibility
// scan covers the document and its child frames in bounded groups. The loads are 360 normal, 1440 normal and 1440 forced colours.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { sameFramePixels } from "../../../../scripts/shared/testing/pixels.mjs";
import { resolveCandidateRoot } from "../../../../scripts/shared/testing/roots.mjs";
import { judgeMeasure } from "../support/geometry/judge.mjs";
import {
	assertScannedDesignSystemFrames,
	designSystemFrameGroups,
} from "../support/look/design-system-frame-groups.mjs";
import {
	frameSelector,
	installDesignSystemScanMaterializer,
	scanDesignSystemFrames,
} from "../support/look/design-system-scan-frames.mjs";
import { captureDesignSystemSpecimen } from "../support/look/design-system-specimen-clip.mjs";
import { PHONE_BELOW } from "../support/viewports.mjs";

const SPECIMEN_PAGES = ["family", "sites"];

const designSystemPath = (name) => `docs/design-system/${name}.html`;

// The host must fit the 1440 px specimen as well as the sticky labels and scrollbar.
const HOST_VIEWPORT = { width: 1920, height: 900 };

const LOADS = [
	{ width: 360, mode: "normal" },
	{ width: 1440, mode: "normal" },
	{ width: 1440, mode: "forced-colours" },
];

const reference = process.env.REFERENCE_REVIEW ?? process.env.REFERENCE;

const candidateRoot = resolveCandidateRoot(
	process.env.CANDIDATE_REVIEW || undefined,
);

const axeRequire = createRequire(import.meta.resolve("@axe-core/playwright"));

// AxeBuilder may swallow a child-frame error. Count only fulfilled runPartial calls.
const axeSource =
	axeRequire("axe-core").source +
	`
	;(() => {
		const run = window.axe.runPartial;
		window.axe.runPartial = async function (...args) {
			const result = await run.apply(this, args);
			window.__designSystemAxeScans = (window.__designSystemAxeScans || 0) + 1;
			return result;
		};
	})();`;

const deviceTag = (width) => (width < PHONE_BELOW ? "@phone" : "@desktop");

const readLoadedDesignSystemIds = async (page) => {
	const ids = await page
		.locator("iframe")
		.evaluateAll((frames) => frames.map((frame) => frame.dataset.frame));
	assert.equal(page.frames().length - 1, ids.length);
	return ids;
};

const attachAccessibilityScan = (testInfo, violations, frames) =>
	testInfo.attach("accessibility scan", {
		body: JSON.stringify({ frames, violations }, null, 2),
		contentType: "application/json",
	});

const openDesignSystem = async (browser, root, { name, width, mode }) => {
	const context = await browser.newContext({
		viewport: HOST_VIEWPORT,
		...(mode === "forced-colours" ? { forcedColors: "active" } : {}),
	});
	const page = await context.newPage();
	await page.addInitScript(installDesignSystemScanMaterializer);
	await page.goto(pathToFileURL(join(root, designSystemPath(name))).href);
	await page.selectOption("select[data-axis=width]", String(width));
	await page.selectOption("select[data-axis=mode]", mode);
	await page.evaluate(() => {
		for (const frame of document.querySelectorAll("iframe"))
			frame.loading = "eager";
	});
	for (const frame of page.frames()) await frame.waitForLoadState("load");
	await page.waitForFunction(() =>
		[...document.querySelectorAll("iframe")].some((frame) => frame.srcdoc),
	);
	return { context, page };
};

if (!reference)
	test("prepared review builds supply the design system frames", () => {
		assert.fail(
			"Set REFERENCE_REVIEW to the prepared reference for registered states and scenes",
		);
	});

const registerDesignSystemPage = (name, load) => {
	const markup = readFileSync(
		join(candidateRoot, designSystemPath(name)),
		"utf8",
	);
	const rows = [
		...markup.matchAll(
			/<tr class="element" data-row="(\d+)" id="[a-z-]+"><th colspan="5">([^<]*?)(?: ?<a|<\/th>)/g,
		),
	].map((match) => ({ index: Number(match[1]), row: match[2].trim() }));
	const frameGroups = designSystemFrameGroups(markup);
	const label = `${name} ${load.width} ${load.mode}`;
	test.describe(`design system at ${label}`, () => {
		test.describe.configure({ mode: "default" });
		let candidate;
		let compared;
		const scanned = [];
		test.beforeAll(async ({ browser }) => {
			candidate = await openDesignSystem(browser, candidateRoot, {
				name,
				...load,
			});
			if (reference)
				compared = await openDesignSystem(browser, reference, {
					name,
					...load,
				});
		});
		test.afterAll(async () => {
			await candidate?.context.close();
			await compared?.context.close();
		});

		const registerDesignSystemRow = ({ row, index }) => {
			test(`design system row ${row} at ${label} ${deviceTag(load.width)}`, async ({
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
					const {
						png: candidatePng,
						measure,
						layout: candidateLayout,
					} = await captureDesignSystemSpecimen({
						specimen,
						frame,
						page: candidate.page,
						width: load.width,
					});
					const { findings } = judgeMeasure({
						width: load.width,
						measure,
					});
					if (findings.length)
						failures.push(`${title}: ${findings.join("; ")}`);
					if (compared) {
						assert.ok(title);
						const referenceSpecimen = compared.page.getByTitle(title, {
							exact: true,
						});
						await expect(referenceSpecimen).toHaveCount(1);
						const referenceFrame = await (
							await referenceSpecimen.elementHandle()
						).contentFrame();
						const { png: referencePng, layout: referenceLayout } =
							await captureDesignSystemSpecimen({
								specimen: referenceSpecimen,
								frame: referenceFrame,
								page: compared.page,
								width: load.width,
							});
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
		};
		for (const row of rows) registerDesignSystemRow(row);

		test.describe(() => {
			test.describe.configure({ mode: "serial" });
			test(`design system accessibility scan at ${label} ${deviceTag(load.width)}`, async ({
				browserName: _browserName,
			}, testInfo) => {
				const page = candidate.page;
				const ids = await readLoadedDesignSystemIds(page);
				assert.deepEqual(
					ids,
					frameGroups.flat(),
					"every loaded frame has a scan",
				);
				const { violations } = await new AxeBuilder({ page, axeSource })
					.options({ iframes: false })
					.analyze();
				assert.equal(
					await page.evaluate(() => window.__designSystemAxeScans),
					1,
				);
				await attachAccessibilityScan(testInfo, violations, []);
			});
			const createDesignSystemAccessibilityScanFramesCase =
				({ ids }) =>
				async ({ browserName: _browserName }, testInfo) => {
					const page = candidate.page;
					const scan = new AxeBuilder({ page, axeSource });
					for (const id of ids) scan.include(frameSelector(id));
					const { violations, completed, emptyBefore } =
						await scanDesignSystemFrames({
							page,
							ids,
							width: load.width,
							scan: async () => (await scan.analyze()).violations,
						});
					assertScannedDesignSystemFrames(ids, completed);
					scanned.push(...completed);
					await attachAccessibilityScan(testInfo, violations, completed);
					await testInfo.attach("materialized design system frames", {
						body: JSON.stringify({ ids, emptyBefore, completed }),
						contentType: "application/json",
					});
				};
			for (const ids of frameGroups) {
				test(
					`design system accessibility scan frames ${ids[0]}–${ids.at(-1)} at ${label} ${deviceTag(load.width)}`,
					createDesignSystemAccessibilityScanFramesCase({ ids }),
				);
			}
			test(`design system accessibility scan coverage at ${label} ${deviceTag(load.width)}`, async ({
				browserName: _browserName,
			}, testInfo) => {
				const page = candidate.page;
				const ids = await readLoadedDesignSystemIds(page);
				assertScannedDesignSystemFrames(ids, scanned);
				await testInfo.attach("accessibility frame coverage", {
					body: JSON.stringify(scanned),
					contentType: "application/json",
				});
			});
		});
	});
};

for (const name of SPECIMEN_PAGES)
	for (const load of LOADS) registerDesignSystemPage(name, load);

test("the four design system pages open and follow links offline @desktop", async ({
	browser,
}) => {
	const context = await browser.newContext({
		offline: true,
		viewport: HOST_VIEWPORT,
	});
	try {
		const page = await context.newPage();
		await page.goto(
			pathToFileURL(join(candidateRoot, designSystemPath("index"))).href,
		);
		const navigation = page.getByRole("navigation", { name: "Design system" });
		await expect(
			navigation.getByRole("link", { name: "Visual rules" }),
		).toHaveAttribute("aria-current", "page");
		await navigation.getByRole("link", { name: "Family elements" }).click();
		await expect(
			navigation.getByRole("link", { name: "Family elements" }),
		).toHaveAttribute("aria-current", "page");
		const button = page
			.locator("#buttons-and-questions-main-button-normal iframe")
			.first();
		await expect(
			button.contentFrame().locator("#specimen button"),
		).toBeVisible();
		await page
			.locator("#buttons-and-questions-main-button")
			.getByRole("link", { name: "Main button · 1 difference" })
			.click();
		await expect(page.locator("#difference-main-button")).toContainText(
			"Main button",
		);
		await expect(
			navigation.getByRole("link", { name: "Reference" }),
		).toHaveAttribute("aria-current", "page");
		await navigation.getByRole("link", { name: "Site elements" }).click();
		await expect(
			navigation.getByRole("link", { name: "Site elements" }),
		).toHaveAttribute("aria-current", "page");
		await expect(
			page
				.locator("#cards-and-plates-area-overview-normal")
				.locator("iframe")
				.contentFrame()
				.locator("#specimen"),
		).toBeVisible();
		await page
			.getByRole("link", { name: "Main button · Normal", exact: true })
			.first()
			.click();
		await expect(
			page.locator("#buttons-and-questions-main-button-normal"),
		).toBeVisible();
	} finally {
		await context.close();
	}
});
