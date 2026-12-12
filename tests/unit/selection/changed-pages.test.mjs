// Compare build dependencies on small distributions with known consumers.
import { writeFixtureSiteRegistry } from "../../lib/site-registry.mjs";
import { pageSettingsSource } from "../checks/tree.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { reportFixture } from "../../lib/report-fixture.mjs";

const SCRIPT = fileURLToPath(
	new URL("../../../scripts/test/changed-pages.mjs", import.meta.url),
);

function write(root, path, bytes) {
	const file = join(root, path);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, bytes);
}

it("lists exactly the consumers of changed and removed resources, changed HTML and new pages", (t) => {
	const root = mkdtempSync(join(tmpdir(), "page-selection-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const before = join(root, "before");
	const after = join(root, "after");
	const dist = "dist/cloud/";
	for (const tree of [before, after]) {
		write(tree, "src/cloud/pages.json", "{}");
		write(
			tree,
			"src/cloud/pages/config.mjs",
			pageSettingsSource({
				parts: { out: "cloud/parts", files: [{ name: "one" }] },
			}),
		);
		write(
			tree,
			dist + "a.html",
			'<link rel="stylesheet" href="look.css?v=1"><a href="b.html">Next</a>',
		);
		write(tree, dist + "look.css", '@import "nested/font.css";');
		write(
			tree,
			dist + "nested/font.css",
			'@font-face{src:url("local%20face.woff2")}',
		);
		write(tree, dist + "nested/local face.woff2", tree);
		write(
			tree,
			dist + "b.html",
			'<a href="a.html">Back</a><img src="old.svg">',
		);
		write(
			tree,
			dist + "c.html",
			'<a href="old.svg">Download</a><a href="b.html">Next</a>',
		);
		write(
			tree,
			dist + "d.html",
			'<div data-base="parts/" data-part="one"></div>',
		);
		write(tree, dist + "parts/one.js", tree);
		write(tree, dist + "same.html", "<p>Same</p>");
		writeFixtureSiteRegistry(tree);
	}
	write(before, dist + "old.svg", "<svg/>");
	write(before, dist + "gone.html", "<p>Gone</p>");
	write(after, dist + "new.html", "<p>New</p>");
	write(after, dist + "same.html", "<p>Same</p><!-- changed bytes -->");
	const list = join(reportFixture(t, "addresses"), "changed.txt");
	const run = spawnSync(
		process.execPath,
		[
			SCRIPT,
			"cloud",
			"--root=" + after,
			"--against=" + before,
			"--list=" + list,
		],
		{ encoding: "utf8" },
	);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(
		readFileSync(list, "utf8"),
		"cloud/a.html\ncloud/b.html\ncloud/d.html\ncloud/new.html\ncloud/same.html\n",
	);
	assert.match(run.stderr, /6 pages compared, 5 changed, 1 gone/);
	assert.match(run.stderr, /gone: cloud\/cloud\/gone.html/);
});

it("also lists pages whose built loader parts reference a changed runtime image", (t) => {
	const root = mkdtempSync(join(tmpdir(), "page-loader-selection-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const before = join(root, "before");
	const after = join(root, "after");
	for (const tree of [before, after]) {
		for (const site of ["cloudballoon", "cloudsoup"]) {
			write(tree, "src/" + site + "/pages.json", "{}");
			write(
				tree,
				"src/" + site + "/pages/config.mjs",
				pageSettingsSource({
					parts: {
						out: site + "/parts",
						files: [{ name: "questions" }],
					},
				}),
			);
		}
		const balloon = "dist/cloudballoon/";
		const soup = "dist/cloudsoup/";
		const packed = gzipSync(
			JSON.stringify({ services: { one: { iconSrc: "quiz-icon.svg" } } }),
		).toString("base64");
		const index = {
			areas: [{ cards: [{ html: '<img src="search-icon.svg">' }] }],
		};
		write(
			tree,
			balloon + "index.html",
			'<html data-product="cloudballoon"><p>Quiz</p></html>',
		);
		write(
			tree,
			balloon + "parts/questions.js",
			'window.CTales.parts.register("questions",' +
				JSON.stringify(packed) +
				");",
		);
		write(tree, balloon + "quiz-icon.svg", tree);
		write(
			tree,
			soup + "area/index.html",
			'<div data-base="../parts/" data-part="search-index" data-home="../index.html"></div>',
		);
		write(
			tree,
			soup + "parts/search-index.js",
			'window.CTales.parts.register("search-index",' +
				JSON.stringify(index) +
				");",
		);
		write(tree, soup + "search-icon.svg", tree);
		write(tree, soup + "terms.html", "<p>Terms</p>");
		writeFixtureSiteRegistry(tree);
	}
	const run = spawnSync(
		process.execPath,
		[SCRIPT, "all", "--root=" + after, "--against=" + before],
		{ encoding: "utf8" },
	);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(
		run.stdout,
		"cloudballoon/index.html\ncloudsoup/area/index.html\n",
	);
	assert.match(run.stderr, /3 pages compared, 2 changed, 0 gone/);
});

it("finds the build directly under the supplied reference folder", (t) => {
	const root = mkdtempSync(join(tmpdir(), "page-reference-folder-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const before = join(root, "before");
	const after = join(root, "after");
	const page = "dist/fixture/index.html";
	write(before, page, "<p>Local build</p>");
	write(after, page, "<p>Local build</p>");
	write(join(before, "src", "site"), page, "<p>Other build</p>");
	const result = spawnSync(
		process.execPath,
		[SCRIPT, "fixture", "--root=" + after, "--against=" + before],
		{ encoding: "utf8" },
	);
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout, "");
	assert.match(result.stderr, /1 pages compared, 0 changed, 0 gone/);
});
