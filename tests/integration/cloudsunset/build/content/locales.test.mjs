// Substitute words at the locale-file boundary and render the register with those words.
import { buildFootPresentation } from "../../../../../src/shared/build/foot.mjs";
import { readBarMarkup } from "../../../../../src/shared/build/render-bar.mjs";

import assert from "node:assert/strict";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { basename } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import separators from "../../../../../scripts/check/texts/settings.mjs";
import { buildBrowserBundle } from "../../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../../../scripts/shared/config/bundles.mjs";
import { ROOT } from "../../../../../scripts/shared/testing/roots.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../src/shared/build/html.mjs";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../../../src/shared/build/source-record.mjs";

const CLASS_SEP_DOT_PATTERN = /class="sep"[^>]*>DOT</;

const CLASS_ROW_ARROW_ARROW_PATTERN = /class="row-arrow"[^>]*>ARROW</;

const MISSING_REGISTER_PATTERN = /missing\.register/;

const TEXT_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

test("the register and the moved dial use the same translated months, date order and range", async (t) => {
	const read = fs.readFileSync;
	const sources = buildSourceFileReader();
	t.mock.method(fs, "readFileSync", (file, ...args) => {
		const bytes = read(file, ...args);
		if (typeof file !== "string" || !file.includes("/locales/")) return bytes;
		const logical = sources.relativePath(file);
		if (!logical.includes("/locales/")) return bytes;
		const changes = {
			"announce.mjs": { asOf: "{date} selected" },
			"month.mjs": { mar: "Third", apr: "Fourth" },
			"date.mjs": {
				day: "{year}/{month}/{day}",
				monthYear: "{year}/{month}",
				range: "{last} until {first}",
			},
			"page.mjs": { separator: "DOT" },
			"row.mjs": { arrow: "ARROW" },
		};
		const words = readSourceRecord(bytes);
		for (const [key, value] of Object.entries(
			changes[basename(logical)] ?? {},
		)) {
			if (Object.hasOwn(words, key)) words[key] = value;
		}
		return renderSourceRecord(words);
	});
	syncBuiltinESMExports();
	t.after(() => {
		t.mock.restoreAll();
		syncBuiltinESMExports();
	});
	const { renderDayMonthYear: dmy, renderMonthRange: formatMonthRange } =
		await import(
			"../../../../../src/cloudsunset/build/templates/date-text.mjs"
		);
	const { renderPage: page } = await import(
		"../../../../../src/cloudsunset/build/templates/page.mjs"
	);
	const { buildRegisterModel: stand } = await import(
		"../../../../../src/cloudsunset/build/content/register-model.mjs"
	);
	const { buildRegisterPagePresentation } = await import(
		"../../../../../src/cloudsunset/build/content/register-presentation.mjs"
	);
	const day = "2027-03-31";
	const html = page({
		presentation: buildRegisterPagePresentation(
			stand(day),
			day,
			PAGE_ASSETS.logos,
		),
		navigation: {
			bar: readBarMarkup("cloudsunset", PAGE_ASSETS.bar),
			foot: buildFootPresentation({ templatePath: PAGE_ASSETS.foot }),
		},
	});
	const visible = (markup) => markup.replace(/<[^>]+>/g, "");
	assert.equal(dmy(day), "2027/Third/31");
	assert.equal(
		visible(formatMonthRange(day, "2027-04-01")),
		"2027/Fourth until Third",
	);
	assert.equal(visible(formatMonthRange(day, day)), "2027/Third");
	assert.equal(
		visible(formatMonthRange(day, "2028-04-01")),
		"2028/Fourth until 2027/Third",
	);
	assert.match(html, CLASS_SEP_DOT_PATTERN);
	assert.match(html, CLASS_ROW_ARROW_ARROW_PATTERN);
	const { registerFixture } = await import(
		"../../../../fixtures/cloudsunset/register-fixture.mjs"
	);
	const browser = registerFixture(t, { html });
	const { text } = buildBrowserBundle(
		ROOT,
		{
			output: "locale-probe.js",
			contents: `
    import { startRegisterPage, bindRegisterControls, bindRegisterSearch, buildAddressedWalk } from './src/cloudsunset/features/register/register.mjs';
    import { buildLayout } from './src/cloudsunset/features/layout/layout.mjs';
    startRegisterPage(settings, () => undefined);
    bindRegisterControls(buildLayout(), () => undefined);
    bindRegisterSearch();
    buildAddressedWalk("2027-04-01")();
  `,
		},
		BUNDLE_SETTINGS,
	);
	runInNewContext(text, {
		...browser.browser,
		settings: browser.settings,
		URLSearchParams,
	});
	assert.equal(
		browser.select("when").getAttribute("aria-valuetext"),
		"2027/Fourth/1",
	);
	browser.emit(browser.select("back"), "click");
	assert.deepEqual(
		[
			browser.select("when").getAttribute("aria-valuetext"),
			browser.find('[aria-live="polite"]').textContent,
		],
		["2027/Third/31", "2027/Third/31 selected"],
	);
});

test("a missing register word fails by key", async () => {
	const { readRawWord: raw, renderWord: word } = await import(
		"../../../../../src/cloudsunset/build/content/locales.mjs"
	);
	for (const read of [raw, word])
		assert.throws(
			() => read("missing.register"),
			new RegExp(MISSING_REGISTER_PATTERN),
		);
});

test("the range exception applies only between months in period tiles and group headings", () => {
	const root = new URL("../../../../../", import.meta.url);
	const read = (path) => fs.readFileSync(new URL(path, root), "utf8");
	const rows = separators.filter(
		(row) => !row.site || row.site === "cloudsunset",
	);
	assert.deepEqual(rows.map((row) => row.element).sort(), [
		"span.cell-when",
		"span.entry-group-when",
	]);
	const range = rows[0];
	for (const row of rows) {
		assert.equal(row.between, "time");
		assert.equal(row.text, "\u2060–\u2060");
		assert.deepEqual(row.files, ["cloudsunset/index.html"]);
	}
	const uses = (html) => {
		return [...listMarkupNodes(parseHtml(html))]
			.filter((node) => node.type === "text" && node.text.trim() === range.text)
			.map((node) => {
				const parent = node.parent,
					at = parent.children.indexOf(node);
				const month = (el) =>
					el?.name === range.between &&
					TEXT_PATTERN.test(el.attributes.datetime);
				return (
					rows.some(
						(row) =>
							row.element === `${parent.name}.${parent.attributes.class}`,
					) &&
					month(parent.children[at - 1]) &&
					month(parent.children[at + 1])
				);
			});
	};
	const start = '<time datetime="2027-03">Mar</time>';
	const end = '<time datetime="2027-04">Apr 2027</time>';
	assert.deepEqual(
		uses(
			`<p>${start}${range.text}${end}</p><span class="entry-group-when">${range.text}</span>`,
		),
		[false, false],
	);
	const actual = uses(read("dist/cloudsunset/index.html"));
	assert.ok(actual.length > 0);
	assert.ok(actual.every(Boolean));
});
