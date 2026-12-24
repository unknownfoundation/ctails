import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { addressPage } from "../support/addresses/page.mjs";
import {
	readSourceTargets,
	SOURCE_EDGE_SAMPLE,
} from "../support/addresses/source-targets.mjs";
import { measureVisibility } from "../support/family-rules/measure.mjs";
import { findVisibilityFindings } from "../support/family-rules/rules.mjs";
import {
	DESKTOP,
	PHONE,
	VIEWS,
	builtAddress,
} from "../support/look/catalogue-page.mjs";

const registerOpensSeparateTabEnterMiddleCases = ({
	casePages,
	liveBindings,
}) => {
	test("opens a separate tab on Enter and middle click", async () => {
		const address = builtAddress("cloudballoon", casePages.cloudballoon[0]);
		const selector = "[data-web-search]";
		for (const gesture of ["Enter", "middle"]) {
			assert.ok(await liveBindings.tab.load(address, DESKTOP));
			const localDestination = new URL(address);
			localDestination.hash = `web-search-${gesture}`;
			const point = await liveBindings.tab.js(`(() => {
        const link = document.querySelector(${JSON.stringify(selector)});
        if (link?.tagName !== 'A' || !link.href.startsWith('https:') ||
            link.target !== '_blank' || !link.relList.contains('noopener')) return null;
        // Keep the native navigation and avoid sending a search to a remote service.
        link.href = ${JSON.stringify(localDestination.href)};
        link.focus();
        if (document.activeElement !== link) return null;
        const box = link.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      })()`);
			assert.ok(point, "the native search anchor receives focus");
			const popupOpened = liveBindings.tab.page.context().waitForEvent("page");
			if (gesture === "Enter") await liveBindings.tab.key("Enter");
			else
				await liveBindings.tab.page.mouse.click(point.x, point.y, {
					button: "middle",
				});
			const popup = await popupOpened;
			try {
				await popup.waitForURL(localDestination.href);
				assert.equal(
					popup.url(),
					localDestination.href,
					`${gesture} opens the link in a new tab`,
				);
			} finally {
				await popup.close();
			}
			assert.equal(await liveBindings.tab.js("location.href"), address);
		}
	});

	test("keeps both Limits paragraphs as plain text", async () => {
		const page = addressPage(liveBindings.tab);
		await page.setViewport({ ...PHONE, mobile: true });
		for (const service of ["aws-backup", "aws-storage-gateway"]) {
			const url = builtAddress(
				"cloudsoup",
				`storage/${service}/index.html#${service}--limits`,
			);
			await page.open(url);
			// The Limits paragraphs contain plain text.
			const paragraphs = await page.read(
				(id) =>
					[...document.querySelectorAll(`#${id}--limits .see`)].map((row) => [
						row.textContent.trim(),
						row.querySelectorAll("a").length,
					]),
				service,
			);
			assert.ok(
				paragraphs.length > 0 &&
					paragraphs.every(([text, links]) => text && links === 0),
				`${service}: ${JSON.stringify(paragraphs)}`,
			);
		}
	});
};

const registerKeepsIndependentCellsSeparateClosedCases = ({
	liveBindings,
	casePages,
	groupTops,
}) => {
	test("keeps independent cells separate in closed and open Sunset entries", async () => {
		const page = addressPage(liveBindings.tab);
		await page.setViewport({ ...DESKTOP, mobile: false });
		const entry = "#infrastructure-composer";
		const selectors = [
			"#s3-glacier-select",
			"#change-manager",
			"#chime-sdk-sip-media-application",
			"#resource-groups-lifecycle-events",
			entry,
		];
		for (const [address, openEntry] of [
			["index.html", null],
			["index.html#since-2025", null],
			[`index.html${entry}`, entry],
		]) {
			const url = builtAddress("cloudsunset", address);
			await page.open(url);
			await page.until(
				() => document.documentElement.classList.contains("is-live"),
				"Sunset did not settle its opening address",
			);
			const rows = await page.read(
				(targetSelectors) =>
					targetSelectors.map((selector) => {
						const row = document.querySelector(selector);
						const head = row.querySelector(".row-head");
						const card = row.querySelector(".card");
						return {
							selector,
							grid: getComputedStyle(head).display,
							open: card.getClientRects().length > 0,
							hasClippedLabel: getComputedStyle(
								head.querySelector(".visually-hidden"),
							).clipPath,
						};
					}),
				selectors,
			);
			assert.ok(
				rows.every(
					(row) => row.grid === "grid" && row.hasClippedLabel === "inset(50%)",
				),
			);
			for (const row of rows)
				assert.equal(
					row.open,
					row.selector === openEntry,
					`${address} ${row.selector}`,
				);
			const observations = await measureVisibility({
				page,
				view: DESKTOP,
				shadowToken: "#123456",
				tab: liveBindings.tab,
			});
			const context = {
				product: "cloudsunset",
				productUrl: new URL(".", url).href,
				fieldNames: new Set(),
				listValues: new Map(),
			};
			const findings = findVisibilityFindings(observations, context).filter(
				(item) => item.rule === "G18",
			);
			const rowFindings = await page.read(
				(caseFindings, targetSelectors) => {
					const visibleRows = new Set(
						targetSelectors.map((selector) => document.querySelector(selector)),
					);
					return caseFindings.filter((item) =>
						visibleRows.has(
							document.querySelector(item.selector)?.closest(".row"),
						),
					);
				},
				findings,
				selectors,
			);
			assert.deepEqual(rowFindings, []);
		}
	});

	test("shares one top between the two links of a Balloon verdict at 1440 too", async () => {
		assert.ok(
			await liveBindings.tab.load(
				builtAddress("cloudballoon", casePages.cloudballoon[0]),
				DESKTOP,
			),
		);
		const tops = await liveBindings.tab.js(
			`(${groupTops.toString()})(2, ".source-links")`,
		);
		assert.equal(tops.length, 2);
		assert.equal(tops[0], tops[1]);
	});
};

const registerFitsThreeSnowballEdgeCitationsCases = ({
	liveBindings,
	casePages,
	caseSnowballLinkCount,
	caseInlineChipGap,
}) => {
	test("fits the three Snowball Edge citations with 44 px targets at both widths", async () => {
		const page = addressPage(liveBindings.tab);
		const selector = "#snowball-edge .source-link:not([data-web-search])";
		for (const view of VIEWS) {
			assert.ok(
				await liveBindings.tab.load(
					builtAddress("cloudsunset", casePages.cloudsunset[0]),
					view,
				),
			);
			const boxes = await page.read(
				(targetSelector) =>
					[...document.querySelectorAll(targetSelector)].map((link) =>
						link.getBoundingClientRect().toJSON(),
					),
				selector,
			);
			assert.equal(boxes.length, caseSnowballLinkCount);
			const rows = new Set(boxes.map((box) => box.top));
			assert.equal(
				rows.size === 1,
				view === DESKTOP,
				`Snowball Edge at ${view.width}`,
			);
			for (const [index, box] of boxes.slice(1).entries()) {
				const previous = boxes[index];
				if (box.top === previous.top) {
					assert.equal(
						Math.round(box.left - previous.right),
						caseInlineChipGap,
						`Snowball Edge at ${view.width}`,
					);
				}
			}
			const targets = await page.read(
				readSourceTargets,
				selector,
				SOURCE_EDGE_SAMPLE,
			);
			assert.equal(targets.length, caseSnowballLinkCount);
			assert.ok(
				targets.every(({ label, hits }) => hits.every((hit) => hit === label)),
				JSON.stringify(targets),
			);
		}
	});
};

export const registerSourceLinkNavigationCases = ({
	pages: casePages,
	groupTops,
	snowballLinkCount: caseSnowballLinkCount,
	inlineChipGap: caseInlineChipGap,
	liveBindings,
}) => {
	registerOpensSeparateTabEnterMiddleCases({ casePages, liveBindings });

	registerKeepsIndependentCellsSeparateClosedCases({
		liveBindings,
		casePages,
		groupTops,
	});
	registerFitsThreeSnowballEdgeCitationsCases({
		liveBindings,
		casePages,
		caseSnowballLinkCount,
		caseInlineChipGap,
	});
};
