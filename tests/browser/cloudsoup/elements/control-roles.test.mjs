import assert from "node:assert/strict";
import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { resolveCandidateRoot } from "../../../../scripts/shared/testing/roots.mjs";

const candidate = resolveCandidateRoot(process.env.CANDIDATE_REVIEW);

const PHONE = { width: 360, height: 740 };

const WIDE = { width: 1440, height: 900 };

const openPage = async (page, address, viewport) => {
	await page.setViewportSize(viewport);
	await page.goto(
		pathToFileURL(join(candidate, "dist/cloudsoup", address)).href,
	);
	await page.evaluate(() => document.fonts.ready);
};

const RETIREMENT_CARDS = [
	"storage/amazon-s3/index.html",
	"generative-ai/amazon-bedrock/index.html",
	"identity/aws-directory-service/index.html",
	"databases/amazon-timestream/index.html",
	"business-applications/amazon-workspaces/index.html",
];

const findSplitWords = (fields) => {
	const broken = [];
	for (const field of fields) {
		const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
		for (let text = walker.nextNode(); text; text = walker.nextNode()) {
			for (const match of text.textContent.matchAll(/\S+/g)) {
				const range = document.createRange();
				range.setStart(text, match.index);
				range.setEnd(text, match.index + match[0].length);
				if (range.getClientRects().length > 1) broken.push(match[0]);
			}
		}
	}
	return broken;
};

for (const address of RETIREMENT_CARDS) {
	test(`replacement names wrap only between words on ${address} @phone`, async ({
		page,
	}) => {
		await openPage(page, address, PHONE);
		const fields = page.locator(".retire.is-part .replacement [data-field]");
		expect(await fields.count()).toBeGreaterThan(0);
		assert.deepEqual(await fields.evaluateAll(findSplitWords), []);
	});
}

const readFace = (face) => {
	const style = getComputedStyle(face);
	return {
		block: parseFloat(style.paddingBlockStart),
		inline: parseFloat(style.paddingInlineStart),
		leading: parseFloat(style.lineHeight) / parseFloat(style.fontSize),
	};
};

test("Areas and Close use the family text press inset and leading @phone", async ({
	page,
}) => {
	await openPage(page, "storage/index.html", PHONE);
	const areas = page.locator(".areas-button > .press-face");
	await expect(areas).toBeVisible();
	assert.deepEqual(await areas.evaluate(readFace), {
		block: 8,
		inline: 16,
		leading: 1.25,
	});
	await page.locator(".icon-button.press-control").click();
	const close = page.locator(".close.press-control > .press-face");
	await expect(close).toBeVisible();
	assert.deepEqual(await close.evaluate(readFace), {
		block: 8,
		inline: 16,
		leading: 1.25,
	});
});

for (const viewport of [PHONE, WIDE]) {
	test(`web search has the quiet outlined face at ${viewport.width}`, async ({
		page,
	}) => {
		await openPage(page, "storage/amazon-s3/index.html", viewport);
		const search = page.locator(".web-search-mark").first();
		await expect(search).toBeVisible();
		const shadow = await search.evaluate(
			(link) => getComputedStyle(link).boxShadow,
		);
		assert.match(shadow, /inset$/);
		assert.doesNotMatch(shadow, /(?:inset|px),\s/);
	});
	test(`a page and modal notice have the same retry face at ${viewport.width}`, async ({
		page,
	}) => {
		await openPage(page, "storage/index.html", viewport);
		const retry = page.locator("[data-notice-retry]");
		await page.evaluate(() => {
			const plate = document.querySelector(".page-notice");
			plate.dataset.kind = "error";
			plate.querySelector(".notice-words").textContent = "A notice";
			plate.querySelector("[data-notice-retry]").hidden = false;
			plate.querySelector("[data-notice-acknowledge]").hidden = true;
			plate.showPopover();
		});
		await expect(retry).toBeVisible();
		const readSkin = (button) => {
			const face = getComputedStyle(button.firstElementChild);
			return [
				face.backgroundColor,
				face.color,
				face.boxShadow,
				face.borderRadius,
				face.padding,
				face.lineHeight,
				getComputedStyle(button, "::before").backgroundColor,
			];
		};
		const before = await retry.evaluate(readSkin);
		await page.evaluate(() => {
			const dialog = document.querySelector("#about");
			if (dialog.open) dialog.close();
			dialog.showModal();
		});
		await expect(
			page.locator("dialog:modal > #page-notices .page-notice:popover-open"),
		).toBeVisible();
		assert.deepEqual(await retry.evaluate(readSkin), before);
	});
}
