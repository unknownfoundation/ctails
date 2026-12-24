// One local publication connects the real readers, renderer, compilers, distribution and lock.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { createHash } from "node:crypto";
import {
	existsSync,
	readFileSync,
	readdirSync,
	rmSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { after, before, it } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../src/shared/build/html.mjs";
import { readSiteBuild } from "../../../../../src/shared/build/places.mjs";
import { resolveParts } from "../../../../../src/shared/build/resolve-parts.mjs";
import { readLogicalScriptAddress } from "../../../../shared/delivery/script-addresses.mjs";
import { PART_DELIVERY } from "../../../../shared/config/part-delivery.mjs";
import {
	readPart,
	renderListScript,
} from "../../../../shared/delivery/write-parts.mjs";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";
import {
	ENTRY,
	EXAMPLE_NAME,
	PART_SOURCE,
	PART_TEXT,
	prepareExampleSite,
	PRODUCT,
} from "./fixtures/prepare-example-site.mjs";

const ONLY_IF_NO_ASSEMBLY_IS_RUNNING_PATTERN = /only if no assembly is running/;

const ONE_PRODUCT_BUILD_SUMMARY_PATTERN =
	/^site: 1 products, \d+ shared files, \d+ files total$/m;

const LEADING_SITE_ASSEMBLY_LOCKED_PATTERN = /^site: .*assembly.*locked/;

const GREEN_CLOUD_LAYER_PATTERN = /@layer cloud[\s\S]*color:\s*green/;

let root;

let dist;

let lock;

let staleRefusal;

let publication;

const runAssembly = (...args) =>
	spawnSync(
		process.execPath,
		[join(root, "scripts/build/site/site.mjs"), ...args],
		{
			cwd: root,
			encoding: "utf8",
		},
	);

const publishedBytes = (folder = dist) =>
	Object.fromEntries(
		readdirSync(folder, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) => {
				const path = join(entry.parentPath, entry.name);
				return [relative(folder, path), readFileSync(path)];
			}),
	);

before(() => {
	root = buildTestScratch("example-publication-");
	dist = join(root, "dist");
	lock = `${dist}.assembly-lock`;
	prepareExampleSite(root);

	writeFileSync(lock, "", { flag: "wx" });
	staleRefusal = runAssembly("--build");
	assert.equal(existsSync(dist), false);
	assert.ok(existsSync(lock));
	unlinkSync(lock);
	publication = runAssembly("--build");
	assert.equal(publication.status, 0, publication.stderr + publication.stdout);
});

after(() => {
	if (root) rmSync(root, { force: true, recursive: true });
});

it("names the exact stale lock and allows assembly after the developer removes it", () => {
	assert.equal(
		staleRefusal.status,
		1,
		staleRefusal.stderr + staleRefusal.stdout,
	);
	assert.ok(staleRefusal.stderr.includes(`remove ${lock}`));
	assert.match(staleRefusal.stderr, ONLY_IF_NO_ASSEMBLY_IS_RUNNING_PATTERN);
	assert.match(publication.stdout, ONE_PRODUCT_BUILD_SUMMARY_PATTERN);
	assert.ok(existsSync(join(dist, PRODUCT, "index.html")));
	assert.equal(existsSync(lock), false);
});

it("refuses the full build while the destination is locked, leaving the published files and siblings intact", () => {
	writeFileSync(lock, "", { flag: "wx" });
	try {
		const siblings = readdirSync(root).sort();
		const prior = publishedBytes();
		const refused = runAssembly("--build");
		assert.equal(refused.status, 1, refused.stderr + refused.stdout);
		assert.equal(refused.stdout, "");
		assert.match(refused.stderr, LEADING_SITE_ASSEMBLY_LOCKED_PATTERN);
		assert.ok(refused.stderr.includes(dist));
		assert.ok(refused.stderr.includes(lock));
		assert.deepEqual(readdirSync(root).sort(), siblings);
		assert.equal(readFileSync(lock, "utf8"), "");
		assert.deepEqual(publishedBytes(), prior);
	} finally {
		unlinkSync(lock);
	}
});

for (const signal of ["SIGINT", "SIGTERM"]) {
	for (const target of ["process group", "assembly process"]) {
		it(`restores the publication and releases its lock after ${signal} to the ${target}`, {
			timeout: 10000,
		}, async (t) => {
			const interruptedRoot = buildTestScratch("interrupted-publication-");
			const interruptedDist = join(interruptedRoot, "dist");
			const interruptedLock = `${interruptedDist}.assembly-lock`;
			let child;
			let completed;
			t.after(async () => {
				if (child?.pid && child.exitCode === null && child.signalCode === null)
					process.kill(-child.pid, "SIGKILL");
				await completed;
				rmSync(interruptedRoot, { recursive: true, force: true });
			});
			prepareExampleSite(interruptedRoot);
			const args = [
				join(interruptedRoot, "scripts/build/site/site.mjs"),
				"--build",
			];
			const options = { cwd: interruptedRoot, encoding: "utf8" };
			const initial = spawnSync(process.execPath, args, options);
			assert.equal(initial.status, 0, initial.stderr);
			const prior = publishedBytes(interruptedDist);
			const stage = join(
				interruptedRoot,
				"scripts/build/render-pages/render-pages.mjs",
			);
			const originalStage = readFileSync(stage);
			const partial = join(interruptedDist, "partial.txt");
			// The stage stays alive until its group is interrupted or its parent closes stdin.
			writeFileSync(
				stage,
				[
					'import { mkdirSync, writeFileSync } from "node:fs";',
					`mkdirSync(${JSON.stringify(interruptedDist)}, { recursive: true });`,
					`writeFileSync(${JSON.stringify(partial)}, "partial publication");`,
					'console.log("stage ready"); process.stdin.resume(); process.stdin.on("end", () => { process.exitCode = 1; });',
				].join("\n"),
			);
			child = spawn(process.execPath, args, {
				cwd: interruptedRoot,
				detached: true,
				stdio: ["pipe", "pipe", "pipe"],
			});
			completed = once(child, "close");
			const [ready] = await once(child.stdout, "data");
			assert.equal(ready.toString().trim(), "stage ready");
			assert.ok(existsSync(interruptedLock));
			assert.ok(existsSync(partial));

			const refused = spawnSync(process.execPath, args, options);
			assert.equal(refused.status, 1, refused.stderr);
			assert.match(refused.stderr, LEADING_SITE_ASSEMBLY_LOCKED_PATTERN);
			assert.ok(existsSync(interruptedLock));

			process.kill(target === "process group" ? -child.pid : child.pid, signal);
			child.stdin.end();
			assert.deepEqual(await completed, [null, signal]);
			const lockRemains = existsSync(interruptedLock);
			const priorRestored = isDeepStrictEqual(
				publishedBytes(interruptedDist),
				prior,
			);
			writeFileSync(stage, originalStage);
			const next = spawnSync(process.execPath, args, options);
			assert.deepEqual(
				{ lockRemains, priorRestored, nextStatus: next.status },
				{ lockRemains: false, priorRestored: true, nextStatus: 0 },
				next.stderr,
			);
			assert.deepEqual(publishedBytes(interruptedDist), prior);
		});
	}
}

it("delivers exactly the current parts declared by each product", () => {
	const config = readSiteBuild(PRODUCT, root, "dist");
	const parts = resolveParts(root, config.parts, "dist");
	const declared = parts.files.map(({ name }) => name);
	const folder = join(dist, parts.out);
	assert.deepEqual(declared, ["reference"]);
	assert.deepEqual(readdirSync(folder).map(readLogicalScriptAddress).sort(), [
		"parts.js",
		"parts.json",
		"reference.js",
	]);
	const listed = JSON.parse(
		readFileSync(join(folder, "parts.json"), "utf8"),
	).parts;
	assert.deepEqual(
		listed.map(({ name }) => name),
		declared,
	);
	for (const { name, file, bytes } of listed) {
		const text = readFileSync(join(folder, file), "utf8");
		assert.equal(text, PART_TEXT);
		assert.equal(Buffer.byteLength(text), bytes);
		assert.deepEqual(readPart({ name, text }, PART_DELIVERY).content, {
			name: "Example",
		});
	}
});

it("publishes only JavaScript files with their content hash in the address", () => {
	const scripts = Object.entries(publishedBytes()).filter(([file]) =>
		file.endsWith(".js"),
	);
	assert.ok(scripts.length > 0);
	for (const [file, bytes] of scripts) {
		const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
		assert.ok(basename(file).endsWith(`.${hash}.js`), file);
	}
});

it("writes delivered script addresses into the page and the loader lists", () => {
	const page = join(dist, PRODUCT, "index.html");
	const html = readFileSync(page, "utf8");
	const addresses = [...listMarkupNodes(parseHtml(html))].flatMap(
		({ name, attributes }) =>
			[
				name === "script" && attributes?.src,
				attributes?.["data-loader"],
				attributes?.["data-part-list"],
			].filter(Boolean),
	);
	assert.equal(addresses.length, 4);
	const scripts = addresses.map((address) => resolve(dirname(page), address));
	for (const file of scripts) assert.ok(existsSync(file), file);
	assert.deepEqual(
		scripts.map((file) => basename(readLogicalScriptAddress(file))).sort(),
		["app.js", "loader.js", "parts.js", "press.js"],
	);
	const list = scripts.find(
		(file) => basename(readLogicalScriptAddress(file)) === "parts.js",
	);
	const { parts } = JSON.parse(
		readFileSync(join(dirname(list), "parts.json"), "utf8"),
	);
	assert.ok(parts.length > 0);
	for (const { file } of parts)
		assert.ok(existsSync(join(dirname(list), file)), file);
	assert.equal(readFileSync(list, "utf8"), renderListScript(parts));
	assert.match(
		readFileSync(join(dist, PRODUCT, "cloudsoup.css"), "utf8"),
		GREEN_CLOUD_LAYER_PATTERN,
	);
});

it("reads the example's real source paths, locale and bytes", () => {
	const sources = buildSourceFileReader(root);
	assert.equal(sources.locate(PART_SOURCE), join(root, PART_SOURCE));
	assert.equal(sources.read(PART_SOURCE, "utf8"), PART_TEXT);
	assert.ok(sources.list("src/cloudsoup").includes(PART_SOURCE));
	assert.ok(
		readFileSync(join(dist, "index.html"), "utf8").includes(
			`<title>${EXAMPLE_NAME}</title>`,
		),
	);
	assert.ok(sources.exists(ENTRY));
});

it("reads source membership in the prepared local publication tree", () => {
	const population = buildSourceFileReader(root).population();
	assert.ok(population.files.has("src/sites.mjs"));
	assert.ok(population.directories.has("src/cloudsoup"));
	assert.ok(existsSync(join(dist, PRODUCT, "index.html")));
	assert.equal(
		population.files.has(join("dist", PRODUCT, "index.html")),
		false,
	);
});
