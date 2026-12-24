import assert from "node:assert/strict";

import { it } from "node:test";

import { compareSite } from "../../../../shared/build-comparison/compare-pages.mjs";

const NO_BUILT_HTML_IN_BEFORE_EXAMPLE_PATTERN =
	/No built HTML in \/before\/example/;

it("reports matching bytes, normalized text, different bytes, additions and removals", () => {
	const site = "example";
	const before = {
		dist: "/before",
		files: [
			"example/index.html",
			"example/old.html",
			"example/view.css",
			"example/frame.png",
		],
	};
	const after = {
		dist: "/after",
		files: [
			"example/index.html",
			"example/new.html",
			"example/view.css",
			"example/frame.png",
		],
	};
	const files = new Map([
		["/before/example/index.html", "<p>Example</p>"],
		["/after/example/index.html", "<p>Example</p>"],
		["/before/example/view.css", "/* Source */ main { color: red; }"],
		["/after/example/view.css", "main{color:red;}"],
		["/before/example/frame.png", "ab"],
		["/after/example/frame.png", "ac"],
	]);
	const counts = { same: 0, sameText: 0, differ: 0, added: 0, gone: 0 };
	const lines = [];
	compareSite(
		{
			before,
			after,
			site,
			strict: false,
			text: { drops: [], pattern: null },
			counts,
		},
		{
			readBytes: (path) => Buffer.from(files.get(path)),
			writeLine: (line) => lines.push(line),
		},
	);
	assert.deepEqual(counts, {
		same: 1,
		sameText: 1,
		differ: 1,
		added: 1,
		gone: 1,
	});
	assert.deepEqual(lines, [
		"GONE     example/old.html",
		"ADDED    example/new.html",
		"as text  example/view.css",
		"DIFFERS  example/frame.png at byte 1: 2 bytes and 2",
	]);
});

it("refuses a prepared inventory without built HTML", () => {
	const before = { dist: "/before", files: ["example/styles.css"] };
	const after = { dist: "/after", files: ["example/index.html"] };
	assert.throws(
		() => compareSite({ before, after, site: "example" }),
		NO_BUILT_HTML_IN_BEFORE_EXAMPLE_PATTERN,
	);
});
