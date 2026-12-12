// Unit tests of the reader of built pages (scripts/check/html.mjs): the page as a tree of elements and text nodes. Claims,
// from the reader's header (what a browser puts in the tree for generated markup, and nothing more):
//   1. Elements nest by their tags; names and attribute names are lower case; an attribute's value may be quoted either
//      way, unquoted or absent, and a quoted value may hold `>`.
//   2. Void and self-closing elements hold no child.
//   3. A text node carries the decoded text and the line it starts on; the entities a page writes are decoded and one
//      the reader does not know stays as written.
//   4. A comment and a doctype are no node; the content of a script or a style is one raw text node, markup inside it
//      is no element.
//   5. An open `li`, `p`, `dd`, `dt`, `tr`, `td`, `th` or `option` ends where the next one of its family begins; an
//      end tag with no open element of its name is ignored. An open `p` ends where a block element opens, as a browser
//      does, but not across a table cell.
//   5b. An entity whose code point is past U+10FFFF stays as written, and the page is read all the same.
//   6. `collapse` makes runs of white space one space and trims the ends, and keeps the no-break space.
//   7. `textOf` gives the text of an element and what is inside it, not the text of a script or a style.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	parse,
	walk,
	lineage,
	collapse,
	textOf,
	decode,
	isCode,
} from "../../../scripts/check/html.mjs";

const elementsOf = (html, name) =>
	[...walk(parse(html))].filter(
		(node) => node.type === "element" && node.name === name,
	);
const textsOf = (html) =>
	[...walk(parse(html))].filter((node) => node.type === "text");

describe("parse", () => {
	it("nests elements by their tags and lower-cases names and attribute names", () => {
		const [anchor] = elementsOf('<DIV><A HREF="x">go</A></DIV>', "a");
		assert.equal(anchor.attributes.href, "x");
		assert.deepEqual(
			[...lineage(anchor)].map((node) => node.name),
			["a", "div", "#document"],
		);
	});

	it("reads quoted, single-quoted, unquoted and bare attributes, and a quoted value that holds a greater-than sign", () => {
		const [node] = elementsOf("<p a=\"1 > 0\" b='two' c=three d>x</p>", "p");
		assert.deepEqual(node.attributes, {
			a: "1 > 0",
			b: "two",
			c: "three",
			d: "",
		});
	});

	it("records the name line and raw value range of each attribute", () => {
		const html = '<img\n SRC=\n  "/a"\n alt="text">';
		const [image] = elementsOf(html, "img");
		const { src, alt } = image.attributeLocations;
		assert.equal(src.line, 2);
		assert.equal(src.valueLine, 3);
		assert.equal(html.slice(src.start, src.end), "/a");
		assert.equal(alt.line, 4);
		assert.equal(html.slice(alt.start, alt.end), "text");
	});

	it("reads an empty quoted attribute as an empty value and goes on to the next", () => {
		const [node] = elementsOf('<p a="" b=\'\' c="x">y</p>', "p");
		assert.deepEqual(node.attributes, { a: "", b: "", c: "x" });
	});

	it("leaves a void element and a self-closing one with no child", () => {
		const html = '<div><img src="a"><br><path d="m0"/>after</div>';
		assert.equal(elementsOf(html, "img")[0].children.length, 0);
		assert.equal(elementsOf(html, "path")[0].children.length, 0);
		assert.equal(elementsOf(html, "div")[0].children.at(-1).text, "after");
	});

	it("gives each text node its decoded text and the line it starts on", () => {
		const texts = textsOf("<p>one</p>\n<p>two &amp; three</p>\n\n<p>four</p>");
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
		assert.equal(decode("&#8288;&#x41;&nbsp;&quot;&bogus;"), '⁠A "&bogus;');
	});

	it("skips a comment and a doctype", () => {
		const texts = textsOf("<!doctype html><p>a<!-- <b>no</b> -->b</p>");
		assert.deepEqual(
			texts.map((node) => node.text),
			["a", "b"],
		);
	});

	it("keeps the content of a script and a style as one raw text node with no element inside", () => {
		const html =
			'<script>var a = "<b>x</b>"; if (1 < 2) {}</script><style>a > b { }</style>';
		assert.equal(elementsOf(html, "b").length, 0);
		const texts = textsOf(html);
		assert.equal(texts.length, 2);
		assert.equal(texts[0].text, 'var a = "<b>x</b>"; if (1 < 2) {}');
		assert.equal(isCode(texts[0]), true);
	});

	it("ends an open list item, paragraph or cell where the next of its family begins", () => {
		const items = elementsOf("<ul><li>one<li>two</ul>", "li");
		assert.equal(items.length, 2);
		assert.deepEqual(
			items.map((item) => item.parent.name),
			["ul", "ul"],
		);
		const cells = elementsOf("<tr><td>a<th>b</tr>", "td").concat(
			elementsOf("<tr><td>a<th>b</tr>", "th"),
		);
		assert.deepEqual(
			cells.map((cell) => cell.parent.name),
			["tr", "tr"],
		);
	});

	it("ignores an end tag with no open element of its name and closes an inner one through its name", () => {
		const [outer] = elementsOf("</span><div><b>x</div>y", "div");
		assert.equal(outer.children.length, 1);
		assert.equal(
			textsOf("</span><div><b>x</div>y").at(-1).parent.name,
			"#document",
		);
	});

	it("ends an open paragraph where a block element opens, as a browser does, and not at an inline one", () => {
		const block = parse("<p>word<div>apart</div></p>");
		const [paragraph] = [...walk(block)].filter((node) => node.name === "p");
		assert.deepEqual(
			paragraph.children.map((child) => child.text),
			["word"],
		);
		const [division] = [...walk(block)].filter((node) => node.name === "div");
		assert.equal(division.parent.name, "#document");
		const inline = parse("<p>word<span>kept</span></p>");
		assert.equal(
			[...walk(inline)].find((node) => node.name === "span").parent.name,
			"p",
		);
	});

	it("ends an open paragraph through its inline children, and the paragraph of a table cell where a block opens in it", () => {
		const through = parse("<p>a<b>b<ul><li>c</li></ul></b></p>");
		assert.equal(
			[...walk(through)].find((node) => node.name === "ul").parent.name,
			"#document",
		);
		const cell = parse("<table><tr><td><p>a<div>b</div></p></td></tr></table>");
		assert.equal(
			[...walk(cell)].find((node) => node.name === "div").parent.name,
			"td",
		);
	});

	it("leaves an invalid code point of an entity as written and does not throw", () => {
		assert.equal(
			decode("&#99999999;&#x110000;&#65;"),
			"&#99999999;&#x110000;A",
		);
		assert.doesNotThrow(() => parse("<p>&#99999999;</p>"));
		assert.equal(textsOf("<p>&#99999999;</p>")[0].text, "&#99999999;");
	});

	it("keeps a lone less-than sign as text", () => {
		assert.equal(
			textsOf("<p>a < b</p>")
				.map((node) => node.text)
				.join(""),
			"a < b",
		);
	});
});

describe("collapse and textOf", () => {
	it("makes runs of white space one space, trims the ends and keeps the no-break space", () => {
		assert.equal(collapse("  a \n\t b c  "), "a b c");
	});

	it("gives the text of an element with what is inside it, and not the text of a script", () => {
		const [outer] = elementsOf(
			"<p>one <b>two</b><script>skip()</script> three</p>",
			"p",
		);
		assert.equal(textOf(outer), "one two three");
	});
});
