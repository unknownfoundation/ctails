import { expect, test } from "@playwright/test";
import { openSourceModulePage } from "../support/source-module-page.mjs";

const binding = new URL(
	"../../../../src/shared/sources/bind-wrapped-selection.mjs",
	import.meta.url,
);

const markup = `
	<style>
		.source-link { display: inline-block; position: relative; inline-size: 8ch; }
		.selection-fragment { position: absolute; background: #87ceeb; }
	</style>
	<nav id="sources" aria-label="Source list">
		<a id="first" class="source-link" href="#first"><span>First wrapped source label</span></a>
		<a id="second" class="source-link" href="#second"><span>Second wrapped source label</span></a>
		<a id="short" class="source-link" href="#short"><span>Single</span></a>
	</nav>
	<a id="outside" class="source-link" href="#outside"><span>An outside source label</span></a>`;

const script = `
	import { bindWrappedSelection } from "/binding.mjs";
	bindWrappedSelection(document, window, document.querySelector("#sources"));`;

const select = (page, id, part = "whole") =>
	page.locator(`#${id} > span:last-child`).evaluate((label, recordPart) => {
		const range = document.createRange();
		if (recordPart === "whole") range.selectNodeContents(label);
		else {
			range.setStart(label.firstChild, 0);
			range.setEnd(label.firstChild, recordPart === "partial" ? 2 : 0);
		}
		const selection = document.getSelection();
		selection.removeAllRanges();
		selection.addRange(range);
	}, part);

test.beforeEach(({ page }) =>
	openSourceModulePage({ page, source: binding, markup, script }),
);

test("a native range over a wrapped link is painted and hidden from assistive reading", async ({
	page,
}) => {
	await select(page, "first");
	const fragments = page.locator("#first .selection-fragment");
	await expect.poll(() => fragments.count()).toBeGreaterThan(1);
	await expect(
		page.locator("#first .selection-fragment:not([aria-hidden=true])"),
	).toHaveCount(0);
	await expect(fragments.first()).toBeVisible();
	await select(page, "first", "partial");
	await expect(fragments).toHaveCount(1);
	await select(page, "first", "collapsed");
	await expect(fragments).toHaveCount(0);
	await expect(page.locator("#first[data-painted-selection]")).toHaveCount(0);
});

test("a new native selection removes the old fragments and respects the source-list boundary", async ({
	page,
}) => {
	await select(page, "first");
	await expect(
		page.locator("#first .selection-fragment").first(),
	).toBeVisible();
	await select(page, "second");
	await expect(
		page.locator("#second .selection-fragment").first(),
	).toBeVisible();
	await expect(
		page.locator("#first .selection-fragment, #first[data-painted-selection]"),
	).toHaveCount(0);
	await select(page, "outside");
	await expect(page.locator("#second[data-painted-selection]")).toHaveCount(0);
	await expect(
		page.locator(".selection-fragment, [data-painted-selection]"),
	).toHaveCount(0);
	await select(page, "short");
	await expect(page.locator("#short .selection-fragment")).toHaveCount(0);
});
