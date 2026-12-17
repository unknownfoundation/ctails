import assert from "node:assert/strict";

import { it } from "node:test";

import { compareTrees } from "../../../../shared/build-comparison/compare-trees.mjs";

it("lists changed and removed trees once per page and ignores comments and attribute order", () => {
	const before = new Map([
		["first/first/index.html", "before"],
		["first/first/changed.html", "outer"],
		["second/second/changed.html", "text"],
		["first/first/old.html", "unused"],
	]);
	const after = new Map([
		["first/first/index.html", "after"],
		["first/first/changed.html", "inner"],
		["second/second/changed.html", "other"],
		["second/second/new.html", "unused"],
	]);
	const markup = {
		before: '<main id="first" class="view"><!-- Source -->Exact</main>',
		after: '<main class="view" id="first">Exact</main>',
		outer: "<main><p>Exact</p><span></span></main>",
		inner: "<main><p>Exact<span></span></p></main>",
		text: "<main>Exact</main>",
		other: "<main>Exact </main>",
	};
	const reports = [];
	const messages = [];
	compareTrees(before, after, {
		output: "/report.txt",
		readBytes: (key) => Buffer.from(markup[key]),
		writeList: (path, list) => reports.push([path, list]),
		writeLine: (message) => messages.push(message),
	});

	assert.deepEqual(reports, [
		[
			"/report.txt",
			"first/changed.html\nfirst/old.html\nsecond/changed.html\nsecond/new.html\n",
		],
	]);
	assert.deepEqual(messages, [
		"same-tree: 5 pages checked, 2 changed, 1 new, 1 gone, 4 listed",
	]);
});
