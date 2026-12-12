// Substitute words at the locale-file boundary and render the register with those words.
import { ROOT } from "../../lib/roots.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { basename } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { parse, walk } from "../../../scripts/check/html.mjs";
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";
import { browserBundle } from "../../../scripts/build/browser-bundle.mjs";

test("the register and the moved dial use the same translated months, date order and range", async (t) => {
	const read = fs.readFileSync;
	const sources = openSourceFiles();
	t.mock.method(fs, "readFileSync", (file, ...args) => {
		const bytes = read(file, ...args);
		if (typeof file !== "string" || !file.includes("/locales/")) return bytes;
		const logical = sources.relativePath(file);
		if (!logical.includes("/locales/")) return bytes;
		const changes = {
			"announce.json": { asOf: "{date} selected" },
			"month.json": { mar: "Third", apr: "Fourth" },
			"date.json": {
				day: "{year}/{month}/{day}",
				monthYear: "{year}/{month}",
				range: "{last} until {first}",
			},
			"page.json": { separator: "DOT" },
			"row.json": { arrow: "ARROW" },
		};
		const words = JSON.parse(bytes);
		for (const [key, value] of Object.entries(
			changes[basename(logical)] ?? {},
		)) {
			if (Object.hasOwn(words, key)) words[key] = value;
		}
		return JSON.stringify(words);
	});
	syncBuiltinESMExports();
	t.after(() => {
		t.mock.restoreAll();
		syncBuiltinESMExports();
	});
	const { formatDayMonthYear: dmy, renderMonthRange: monthRange } =
		await import(
			"../../../src/cloudsunset/features/register/views/date-text.mjs"
		);
	const { renderPage: page } = await import(
		"../../../src/cloudsunset/pages/page.mjs"
	);
	const { buildRegisterModel: stand } = await import(
		"../../../src/cloudsunset/pages/register-model.mjs"
	);
	const day = "2027-03-31";
	const html = page(day, stand(day));
	const visible = (markup) => markup.replace(/<[^>]+>/g, "");
	assert.equal(dmy(day), "2027/Third/31");
	assert.equal(
		visible(monthRange(day, "2027-04-01")),
		"2027/Fourth until Third",
	);
	assert.equal(visible(monthRange(day, day)), "2027/Third");
	assert.equal(
		visible(monthRange(day, "2028-04-01")),
		"2028/Fourth until 2027/Third",
	);
	assert.match(html, /class="sep"[^>]*>DOT</);
	assert.match(html, /class="row-arrow"[^>]*>ARROW</);
	const payload = html.match(/id="sunset-words">([^<]+)</)[1];
	let announcement;
	const document = {
		getElementById: () => ({ textContent: payload, closest: () => ({}) }),
		querySelectorAll: () => [],
		createElement: () => ({ setAttribute() {} }),
		body: {
			prepend(element) {
				announcement = element;
			},
		},
	};
	const { text } = browserBundle(ROOT, {
		output: "locale-probe.js",
		contents: `
    import { initializeRegister, indexOf, tellDay, format, monthRange } from './src/cloudsunset/adapters/register-page.mjs';
    initializeRegister({ params: {}, reviewQuery: new URLSearchParams() });
    const march = indexOf("2027-03-31");
    tellDay(march);
    globalThis.result = [format(march), monthRange(march, march), monthRange(march, indexOf("2027-04-01")),
      monthRange(march, indexOf("2028-04-01"))];
  `,
	});
	const context = {
		document,
		REVIEW_QUERY: new URLSearchParams(),
		URLSearchParams,
		matchMedia: () => ({ matches: false }),
	};
	runInNewContext(text, context);
	assert.deepEqual(
		[...context.result, announcement.textContent],
		[
			"2027/Third/31",
			"2027/Third",
			"2027/Fourth until Third",
			"2028/Fourth until 2027/Third",
			"2027/Third/31 selected",
		],
	);
});

test("a missing register word fails by key", async () => {
	const { readRawWord: raw, renderWord: word } = await import(
		"../../../src/cloudsunset/pages/locales.mjs"
	);
	for (const read of [raw, word])
		assert.throws(() => read("missing.register"), /missing\.register/);
});

test("the range exception applies only between months in period tiles and group headings", () => {
	const root = new URL("../../../", import.meta.url);
	const read = (path) => fs.readFileSync(new URL(path, root), "utf8");
	const rows = JSON.parse(read("scripts/check/texts/allowed.json")).filter(
		(row) => !row.site || row.site === "cloudsunset",
	);
	assert.deepEqual(rows.map((row) => row.element).sort(), [
		"span.cell-when",
		"span.sub-when",
	]);
	const range = rows[0];
	for (const row of rows) {
		assert.equal(row.between, "time");
		assert.equal(row.text, "\u2060–\u2060");
		assert.deepEqual(row.files, ["cloudsunset/index.html"]);
	}
	function uses(html) {
		return [...walk(parse(html))]
			.filter((node) => node.type === "text" && node.text.trim() === range.text)
			.map((node) => {
				const parent = node.parent,
					at = parent.children.indexOf(node);
				const month = (el) =>
					el?.name === range.between &&
					/^\d{4}-(0[1-9]|1[0-2])$/.test(el.attributes.datetime);
				return (
					rows.some(
						(row) =>
							row.element === parent.name + "." + parent.attributes.class,
					) &&
					month(parent.children[at - 1]) &&
					month(parent.children[at + 1])
				);
			});
	}
	const start = '<time datetime="2027-03">Mar</time>';
	const end = '<time datetime="2027-04">Apr 2027</time>';
	assert.deepEqual(
		uses(
			`<p>${start}${range.text}${end}</p><span class="sub-when">${range.text}</span>`,
		),
		[false, false],
	);
	const actual = uses(read("dist/cloudsunset/index.html"));
	assert.ok(actual.length > 0);
	assert.ok(actual.every(Boolean));
});
