import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { runWeight } from "../../../../check/weight/weight.mjs";
import { runWeightInventory } from "../../../../report/weight-by-kind/weight-by-kind.mjs";
import { calculateFirstLoadWeight } from "../../../../shared/delivery/first-load-weight.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import { buildSettingsReader } from "../../../../shared/testing/fixtures/build-settings-reader.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import { prepareDeliveryBytes } from "../../../../shared/testing/fixtures/delivery-byte-values.mjs";
import { listInlineNoteInputs } from "../../../../shared/testing/fixtures/inline-script-values.mjs";

const MARKUP_TAB_17_1_IMG_PATTERN = /markup\t17\t1\timg/;
const SCRIPT_TAB_5_SOUP_GO_JS_PATTERN = /script\t5\tsoup\/go.js/;
const PICTURE_TAB_2_SOUP_SVG_PATTERN = /picture\t2\tsoup\/a.svg/;
const LEADING_CSS_SECTION_TAB_PATTERN = /^css section\t/;
const HEAD_NOT_ATTRIBUTED_PATTERN = /\(head\)|\(not attributed\)/;

const dist = "/prepared-build/dist";
const prepareInventory = (entries) => {
	const read = prepareDeliveryBytes(dist, entries);
	const inventory = (page, args = [join(dist, page)]) => {
		const lines = [];
		const problems = [];
		const status = runWeightInventory(args, {
			...read,
			writeLine: (line) => lines.push(line),
			writeProblem: (line) => problems.push(line),
		});
		return { status, lines, problems, stdout: lines.join("\n") };
	};
	return { inventory };
};

it("refuses invalid operands and names the missing resource on a readable page", () => {
	const { inventory } = prepareInventory({
		"soup/index.html": '<img src="absent.svg">',
	});
	for (const [args, problem] of [
		[[], "expected <built.html> [--dist=<folder>]"],
		[
			[`${dist}/soup/index.html`, "--dist="],
			"expected <built.html> [--dist=<folder>]",
		],
		[
			["/alternate/soup/index.html"],
			"give --dist=<folder> for a build folder with another name",
		],
		[
			[`${dist}/soup/index.html`],
			`missing local resource: ${dist}/soup/absent.svg`,
		],
	]) {
		const result = inventory("soup/index.html", args);
		assert.equal(result.status, 2);
		assert.deepEqual(result.lines, []);
		assert.deepEqual(result.problems, [`weight-by-kind: ${problem}`]);
	}
});
const entriesIn = (folder, files) =>
	Object.fromEntries(
		Object.entries(files).map(([name, text]) => [join(folder, name), text]),
	);
const largestBuiltWeight = (entries, limit) => {
	const context = buildCheckValues(entriesIn("dist", entries));
	const files = prepareDeliveryBytes(join(context.root, "dist"), entries);
	return runWeight(
		{
			...context,
			readFirstLoad: (page, settings) =>
				calculateFirstLoadWeight(page, { ...settings, ...files }),
		},
		{
			readSettings: buildSettingsReader(context),
			readBudgetPolicy: () => ({ default: limit, sites: {} }),
		},
	);
};

it("accounts for every first-load file once and totals the bytes by kind", () => {
	const html =
		'<main><img src="a.svg"><script src="go.js"></script></main><link rel="stylesheet" href="/soup/one.css"><link rel="preload" href="meta.json" as="fetch">';
	const css = '@import "two.css";';
	const imported = "a{background:url(a.svg)} @font-face{src:url(face.woff2)}";
	const entries = entriesIn("soup", {
		"index.html": html,
		"one.css": css,
		"two.css": imported,
		"meta.json": "{}",
		"face.woff2": "font bytes",
		"go.js": "go();",
		"a.svg": "é",
	});
	const total = Buffer.byteLength(`${html + css + imported}go();é{}`);
	const { inventory } = prepareInventory(entries);
	const { status, stdout, problems } = inventory("soup/index.html");
	assert.equal(status, 0, problems.join("\n"));
	assert.ok(
		stdout.includes(`6 files including the page, ${total} first-load bytes`),
	);
	const deliveredFiles = [
		...stdout.matchAll(
			/^(html|stylesheet|script|picture|other)\t(\d+)\t(.+)$/gm,
		),
	]
		.map(([, kind, bytes, file]) => [file, kind, Number(bytes)])
		.sort(calculateTextOrder);
	assert.deepEqual(deliveredFiles, [
		["soup/a.svg", "picture", 2],
		["soup/go.js", "script", 5],
		["soup/index.html", "html", Buffer.byteLength(html)],
		["soup/meta.json", "other", 2],
		["soup/one.css", "stylesheet", Buffer.byteLength(css)],
		["soup/two.css", "stylesheet", Buffer.byteLength(imported)],
	]);
	assert.match(stdout, MARKUP_TAB_17_1_IMG_PATTERN);
	assert.match(stdout, SCRIPT_TAB_5_SOUP_GO_JS_PATTERN);
	assert.match(stdout, PICTURE_TAB_2_SOUP_SVG_PATTERN);
	for (const kind of ["section", "kind"]) {
		const measures = [
			...stdout.matchAll(new RegExp(`^html ${kind}\\t(\\d+)`, "gm")),
		];
		assert.equal(
			measures.reduce((sum, match) => sum + Number(match[1]), 0),
			Buffer.byteLength(html),
		);
	}
	const check = largestBuiltWeight(entries, total);
	assert.equal(check.code, 0, check.lines.join("\n"));
	assert.ok(
		check.lines.some((line) => line.includes(`largest ${total} bytes`)),
	);
	const totals = [...stdout.matchAll(/^total\t(\d+)\t(.+)$/gm)]
		.map(([, bytes, kind]) => [kind, Number(bytes)])
		.sort(calculateTextOrder);
	assert.deepEqual(totals, [
		["html", Buffer.byteLength(html)],
		["other", 2],
		["picture", 2],
		["script", 5],
		["stylesheet", Buffer.byteLength(css + imported)],
	]);
	assert.equal(
		totals.reduce((sum, [, bytes]) => sum + bytes, 0),
		total,
	);
});

it("reports only delivered stylesheet bytes even when their sources are known", () => {
	const first = "src/soup/components/first.css";
	const second = "src/soup/components/second.css";
	const staleSource = "src/soup/components/old.css";
	const html =
		'<link rel="stylesheet" href="main.css"><link rel="stylesheet" href="unlisted.css">';
	const unlisted = `/* ---------- ${staleSource} ---------- */\na{color:red}`;
	const css = "@layer soup;\n@layer soup {\na{color:red}b{color:#00f}\n}\n";
	const { inventory } = prepareInventory({
		"soup/index.html": html,
		"soup/main.css": css,
		"soup/unlisted.css": unlisted,
		[`../${first}`]: "/* Keep this reason */\na { color: red; }",
		[`../${second}`]: "b {\n  color: blue;\n}",
	});
	const { status, problems, stdout, lines } = inventory("soup/index.html");
	assert.equal(status, 0, problems.join("\n"));
	assert.ok(
		stdout.includes(
			`3 files including the page, ${Buffer.byteLength(html + css + unlisted)} first-load bytes`,
		),
	);
	assert.ok(
		lines.includes(`stylesheet\t${Buffer.byteLength(css)}\tsoup/main.css`),
	);
	assert.ok(
		lines.includes(
			`stylesheet\t${Buffer.byteLength(unlisted)}\tsoup/unlisted.css`,
		),
	);
	assert.deepEqual(
		lines.filter(
			(line) =>
				LEADING_CSS_SECTION_TAB_PATTERN.test(line) ||
				[first, second, staleSource].some((source) => line.includes(source)) ||
				(!line.startsWith("html section\t") &&
					HEAD_NOT_ATTRIBUTED_PATTERN.test(line)),
		),
		[],
	);
});

const forestStyle =
	"@layer cloud;\n@layer cloud {\nbutton{color:red}main{background:#00f}\n}\n";
const expectForestStyle = (product, sheet, href) => {
	const page = `${product}/index.html`;
	const html = `<link rel="stylesheet" href="${href}">`;
	const { inventory } = prepareInventory({
		[page]: html,
		[`cloudforest/${sheet}`]: forestStyle,
	});
	const { status, problems, lines, stdout } = inventory(page);
	assert.equal(status, 0, problems.join("\n"));
	assert.ok(
		stdout.includes(
			`2 files including the page, ${Buffer.byteLength(html + forestStyle)} first-load bytes`,
		),
	);
	assert.ok(
		lines.includes(
			`stylesheet\t${Buffer.byteLength(forestStyle)}\tcloudforest/${sheet}`,
		),
	);
};

it("reports stylesheet bytes reached through a relative address from another product", () => {
	expectForestStyle("cloudsunset", "table.css", "../cloudforest/table.css");
});

it("raw script bytes retains its observation beside inert prose", () => {
	const page = "cloudballoon/index.html";
	const body = "const whole = 1;";
	for (const { note, attributes } of listInlineNoteInputs()) {
		const markup = `${note}<script${attributes}>${body}</script>`;
		const { inventory } = prepareInventory({
			[page]: markup,
			"cloudballoon/linked.js": "",
		});
		const { status, lines, stdout, problems } = inventory(page);
		assert.equal(status, 0, problems.join("\n"));
		const bodyBytes = Buffer.byteLength(body + (note ? "A reader's note" : ""));
		assert.ok(lines.includes(`html kind\t${bodyBytes}\tscript body`));
		assert.ok(
			stdout.includes(
				`${attributes.includes(" src=") ? 2 : 1} files including the page, ${Buffer.byteLength(markup)} first-load bytes`,
			),
		);
	}
});
