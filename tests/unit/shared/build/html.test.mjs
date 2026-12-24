// Small markup examples distinguish browser parsing rules from text and source positions.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	parseHtml,
	listMarkupNodes,
	readAncestors,
	resolveCollapsedText,
	readTextContent,
	parseHtmlEntities,
} from "../../../../src/shared/build/html.mjs";
import {
	hasClass,
	isCode,
} from "../../../../scripts/shared/delivery/markup-evidence.mjs";

const readElements = (html, name) =>
	[...listMarkupNodes(parseHtml(html))].filter(
		(node) => node.type === "element" && node.name === name,
	);
const readTexts = (html) =>
	[...listMarkupNodes(parseHtml(html))].filter((node) => node.type === "text");

const bindElementClosureCases = () => {
	it("ends an open list item, paragraph or cell where the next of its family begins", () => {
		const items = readElements("<ul><li>one<li>two</ul>", "li");

		assert.equal(items.length, 2);
		assert.deepEqual(
			items.map((item) => item.parent.name),
			["ul", "ul"],
		);

		const cells = readElements("<tr><td>a<th>b</tr>", "td").concat(
			readElements("<tr><td>a<th>b</tr>", "th"),
		);

		assert.deepEqual(
			cells.map((cell) => cell.parent.name),
			["tr", "tr"],
		);
	});

	it("ignores an end tag with no open element of its name and closes an inner one through its name", () => {
		const [outer] = readElements("</span><div><b>x</div>y", "div");

		assert.equal(outer.children.length, 1);
		assert.equal(
			readTexts("</span><div><b>x</div>y").at(-1).parent.name,
			"#document",
		);
	});

	it("ends an open paragraph where a block element opens, as a browser does, and not at an inline one", () => {
		const block = parseHtml("<p>word<div>apart</div></p>");
		const [paragraph] = [...listMarkupNodes(block)].filter(
			(node) => node.name === "p",
		);

		assert.deepEqual(
			paragraph.children.map((child) => child.text),
			["word"],
		);

		const [division] = [...listMarkupNodes(block)].filter(
			(node) => node.name === "div",
		);

		assert.equal(division.parent.name, "#document");

		const inline = parseHtml("<p>word<span>kept</span></p>");

		assert.equal(
			[...listMarkupNodes(inline)].find((node) => node.name === "span").parent
				.name,
			"p",
		);
	});

	it("ends an open paragraph through its inline children, and the paragraph of a table cell where a block opens in it", () => {
		const through = parseHtml("<p>a<b>b<ul><li>c</li></ul></b></p>");

		assert.equal(
			[...listMarkupNodes(through)].find((node) => node.name === "ul").parent
				.name,
			"#document",
		);

		const cell = parseHtml(
			"<table><tr><td><p>a<div>b</div></p></td></tr></table>",
		);

		assert.equal(
			[...listMarkupNodes(cell)].find((node) => node.name === "div").parent
				.name,
			"td",
		);
	});

	it("leaves an invalid code point of an entity as written and does not throw", () => {
		assert.equal(
			parseHtmlEntities("&#99999999;&#x110000;&#65;"),
			"&#99999999;&#x110000;A",
		);
		assert.doesNotThrow(() => parseHtml("<p>&#99999999;</p>"));
		assert.equal(readTexts("<p>&#99999999;</p>")[0].text, "&#99999999;");
	});

	it("keeps a lone less-than sign as text", () => {
		const html = "<p>a < b</p>";
		const texts = readTexts(html);
		assert.equal(texts.map((node) => node.text).join(""), "a < b");
		assert.equal(texts[1].start, html.indexOf("<", "<p>".length));
		assert.equal(html.slice(texts[1].start, texts[1].end), "<");
	});
};

describe("parseHtml", () => {
	it("nests elements by their tags and lower-cases names and attribute names", () => {
		const [anchor] = readElements('<DIV><A HREF="x">go</A></DIV>', "a");

		assert.equal(anchor.attributes.href, "x");
		assert.deepEqual(
			[...readAncestors(anchor)].map((node) => node.name),
			["a", "div", "#document"],
		);
	});

	it("reads quoted, single-quoted, unquoted and bare attributes, and a quoted value that holds a greater-than sign", () => {
		const [node] = readElements("<p a=\"1 > 0\" b='two' c=three d>x</p>", "p");

		assert.deepEqual(node.attributes, {
			a: "1 > 0",
			b: "two",
			c: "three",
			d: "",
		});
	});

	it("records the name line and raw value range of each attribute", () => {
		const html = '<img\n SRC=\n  "/a"\n alt="text">';
		const [image] = readElements(html, "img");
		const { src, alt } = image.attributeLocations;

		assert.equal(src.line, 2);
		assert.equal(src.valueLine, 3);
		assert.equal(html.slice(src.start, src.end), "/a");
		assert.equal(alt.line, 4);
		assert.equal(html.slice(alt.start, alt.end), "text");
	});

	it("reads an empty quoted attribute as an empty value and goes on to the next", () => {
		const [node] = readElements('<p a="" b=\'\' c="x">y</p>', "p");

		assert.deepEqual(node.attributes, { a: "", b: "", c: "x" });
	});

	it("leaves a void element and a self-closing one with no child", () => {
		const html = '<div><img src="a"><br><path d="m0"/>after</div>';

		assert.equal(readElements(html, "img")[0].children.length, 0);
		assert.equal(readElements(html, "path")[0].children.length, 0);
		assert.equal(readElements(html, "div")[0].children.at(-1).text, "after");
	});

	it("gives each text node its decoded text and the line it starts on", () => {
		const html = "<p>one</p>\n<p>two &amp; three</p>\n\n<p>four</p>";
		const texts = readTexts(html);

		assert.deepEqual(
			texts
				.map((node) => [node.text, node.line])
				.filter(([text]) => text.trim() !== "" && !text.startsWith("\n")),
			[
				["one", 1],
				["two & three", 2],
				["four", 4],
			],
		);
	});

	it("decodes numeric, hexadecimal and named entities and keeps an unknown one as written", () => {
		assert.equal(
			parseHtmlEntities("&#8288;&#x41;&nbsp;&quot;&bogus;"),
			'⁠A "&bogus;',
		);
	});

	it("skips a comment and a doctype", () => {
		const texts = readTexts("<!doctype html><p>a<!-- <b>no</b> -->b</p>");

		assert.deepEqual(
			texts.map((node) => node.text),
			["a", "b"],
		);
	});

	it("keeps the content of a script and a style as one raw text node with no element inside", () => {
		const html =
			'<script>var a = "<b>x</b>"; if (1 < 2) {}</script><style>a > b { }</style>';

		assert.equal(readElements(html, "b").length, 0);

		const texts = readTexts(html);

		assert.equal(texts.length, 2);
		assert.equal(texts[0].text, 'var a = "<b>x</b>"; if (1 < 2) {}');
		assert.equal(isCode(texts[0]), true);
	});

	bindElementClosureCases();
});

describe("reading text from elements", () => {
	it("makes runs of white space one space, trims the ends and keeps the no-break space", () => {
		assert.equal(resolveCollapsedText("  a \n\t b c  "), "a b c");
	});

	it("gives the text of an element with what is inside it, and not the text of a script", () => {
		const [outer] = readElements(
			"<p>one <b>two</b><script>skip()</script> three</p>",
			"p",
		);

		assert.equal(readTextContent(outer), "one two three");
	});
});

it("reports an unquoted attribute’s value range after its separating space", () => {
	const html = "<input\n value=\n example>";
	const [input] = readElements(html, "input");
	const { start, end, valueLine } = input.attributeLocations.value;

	assert.equal(html.slice(start, end), "example");
	assert.equal(valueLine, 3);
	assert.equal(input.attributes.value, "example");
});

it("keeps an empty raw-text element separate from the element after it", () => {
	const root = parseHtml("<script></script>\n<p>Next</p>");
	const [script, , paragraph] = root.children;

	assert.equal(root.line, 1);
	assert.equal(script.name, "script");
	assert.deepEqual(script.children, []);
	assert.equal(paragraph.name, "p");
	assert.equal(paragraph.line, 2);
	assert.equal(readTextContent(paragraph), "Next");
});

it("reads the later attributes after a stray slash or equals sign", () => {
	const [input] = readElements("<input / text=sample = title=guide>", "input");

	assert.deepEqual(input.attributes, { text: "sample", title: "guide" });
});

it("answers false for an element with no class attribute", () => {
	const [plain, marked] = [
		...listMarkupNodes(parseHtml('<span></span><span class="one two"></span>')),
	].filter((node) => node.name === "span");
	assert.equal(hasClass(plain, "two"), false);
	assert.equal(hasClass(marked, "two"), true);
});
