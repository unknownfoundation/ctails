// The host's tree, built from four small product dists and their overlapping family assets.
import { copySourceFolder, copyFixtureFiles } from "../../lib/roots.mjs";
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	cpSync,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	statSync,
	symlinkSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { renderListScript } from "../../../scripts/build/parts.mjs";
import { addRobotsMeta } from "../../../scripts/build/robots.mjs";
import { assembleSite } from "../../../scripts/build/site.mjs";
import {
	makeTree,
	pageSettingsSource,
	removeTrees,
	runCheck,
	writeFixtureSiteRegistry,
} from "../checks/tree.mjs";

const part = "window.CTales.parts.register('data', 'nested part');";
const parts = [
	{
		name: "data",
		file: "data.js",
		bytes: Buffer.byteLength(part),
		checksum: createHash("sha256")
			.update(JSON.stringify("nested part"))
			.digest("hex"),
	},
];
const inlineCatalogue = (areaIds) =>
	'<script type="application/json" id="catalogue">' +
	JSON.stringify({
		areaIds: gzipSync(JSON.stringify(areaIds)).toString("base64"),
		rows: ["storage"],
	}) +
	"</script>";
const balloon = "dist/cloudballoon";
const products = ["cloudsoup", "cloudballoon", "cloudforest", "cloudsunset"];
const ROBOTS =
	"User-agent: *\nDisallow: /\n\nUser-agent: FirstBot\nAllow: /\n\nUser-agent: SecondBot\nAllow: /\n";
const copyBuild = (root) => {
	writeFixtureSiteRegistry(root);
	cpSync(new URL("../../../scripts/", import.meta.url), join(root, "scripts"), {
		recursive: true,
	});
	copyFixtureFiles(root, ["src/shared/lib/escape.mjs"]);
};
const runBuild = (root, command, ...args) =>
	spawnSync(process.execPath, [`scripts/build/${command}.mjs`, ...args], {
		cwd: root,
		encoding: "utf8",
	});

it("N24.03 and N035 standalone rebuilding keeps consumed bytes and prunes an obsolete part exactly once", (t) => {
	const site = "cloudsoup";
	const dist = "dist";
	const image = `${site}/owl.svg`;
	const retired = `${site}/parts/retired.js`;
	const owl =
		'<svg xmlns="http://www.w3.org/2000/svg"><title>Owl</title></svg>';
	const root = makeTree({
		[`${dist}/${site}/index.html`]: '<img src="owl.svg" alt="Owl">',
		[`${dist}/${retired}`]: "unused part",
		[`src/${site}/owl.svg`]: owl,
		[`src/${site}/pages/config.mjs`]: {},
		LICENSE: "Code licence",
		"LICENSE-CONTENT": "Content licence",
	});
	t.after(removeTrees);
	copyBuild(root);
	const expected = [
		`${site}/index.html`,
		image,
		"shared/LICENSE",
		"shared/LICENSE-CONTENT",
	];
	const directory = join(root, dist);
	for (const pruned of [1, 0]) {
		const result = runBuild(root, "dist", site);
		assert.equal(result.status, 0, result.stderr);
		assert.match(
			result.stdout,
			new RegExp(`1 page, 3 files, ${pruned} pruned, 0 faults`),
		);
		assert.deepEqual(
			readdirSync(directory, { recursive: true, withFileTypes: true })
				.filter((entry) => entry.isFile())
				.map((entry) => relative(directory, join(entry.parentPath, entry.name)))
				.sort(),
			expected,
		);
		assert.deepEqual(readFileSync(join(root, dist, image)), Buffer.from(owl));
	}
});

function pageSettingsForFixture() {
	return {
		parts: {
			out: "cloudballoon/parts",
			files: [{ name: "data", source: "source.js" }],
		},
	};
}

function fixture() {
	const files = {
		"src/shared/config/robots-agents.json": {
			allowed: ["FirstBot", "SecondBot"],
		},
		"src/shared/locales/masthead.json": { cloud: "Cloud" },
		"src/shared/locales/bar.json": { products: { cloudsoup: "Soup" } },
		"scripts/check/weight/budgets.json": { default: 512000, sites: {} },
	};
	for (const product of products) {
		const dist = "dist";
		files[`${dist}/${product}/index.html`] = product;
		files[`${dist}/${product}/parts/data.js`] = "nested part";
		files[`${dist}/shared/fonts/shared.woff2`] = "same";
		files[`${dist}/shared/logos/${product}.svg`] = product;
		files[`src/${product}/pages.json`] = {
			pages: { [`${product}/index.html`]: {} },
		};
		files[`src/${product}/pages/config.mjs`] = {};
	}
	files[`${balloon}/index.html`] =
		"cloudballoon" + inlineCatalogue({ storage: ["one", "two"] });
	files["src/cloudballoon/config/quiz-rules.json"] = {
		shouldOfferTwoAnswerQuestions: true,
	};
	files["data/cloudballoon/catalogue.json"] = {
		areas: ["storage"],
		quizzes: [{ id: "storage" }],
		smallestOfferedQuiz: 2,
	};
	files["data/cloudballoon/areas/storage.json"] = {
		id: "storage",
		questions: [{ id: "one" }, { id: "two" }],
	};
	files[`${balloon}/parts/data.js`] = part;
	files[`${balloon}/parts/parts.json`] = { parts };
	files[`${balloon}/parts/parts.js`] = renderListScript(parts);
	files["src/cloudballoon/pages/config.mjs"] = pageSettingsForFixture();
	files["src/cloudforest/pages.json"].pages["cloudforest/deck.html"] = {};
	files["dist/cloudforest/deck.html"] = "deck";
	const root = makeTree(files);
	writeFixtureSiteRegistry(root);
	return { root, out: join(root, "export") };
}

describe("the assembled site", () => {
	after(removeTrees);

	it("refuses assembly when the selected tree has no site root", () => {
		const root = makeTree();
		const registry = join(root, "src/sites.mjs");

		assert.throws(
			() => assembleSite(root, join(root, "export")),
			(error) => error.message.includes(registry),
		);
	});

	it("the root landing page uses the selected root’s current words", () => {
		const { root, out } = fixture();
		const locale = join(root, "src/shared/locales/bar.json");
		for (const name of ["Broth", "Stew"]) {
			writeFileSync(locale, JSON.stringify({ products: { cloudsoup: name } }));
			assembleSite(root, out);
			const html = readFileSync(join(out, "index.html"), "utf8");
			assert.ok(html.includes(`<title>Cloud ${name}</title>`));
			assert.ok(html.includes(`>Cloud ${name}</a>`));
		}
	});

	it("checks part sizes against the selected assembly root’s budget", () => {
		const { root, out } = fixture();
		const budget = join(root, "scripts/check/weight/budgets.json");
		const bytes = Buffer.byteLength(part);
		writeFileSync(budget, JSON.stringify({ default: bytes - 1, sites: {} }));
		assert.throws(
			() => assembleSite(root, out),
			new RegExp(`part data: ${bytes} bytes, over the budget of ${bytes - 1}`),
		);
		assert.equal(existsSync(out), false);
		writeFileSync(budget, JSON.stringify({ default: bytes, sites: {} }));
		assembleSite(root, out);
		assert.equal(
			readFileSync(join(out, "cloudballoon/parts/data.js"), "utf8"),
			part,
		);
	});

	it("replaces an intact older build with the current inventory", () => {
		const { root, out } = fixture();
		assembleSite(root, out);
		const record = join(out, ".ctales-build.json");
		const hashes = JSON.parse(readFileSync(record, "utf8"));
		const sources = Object.fromEntries(
			Object.keys(hashes).map((path) => [
				path,
				{ product: path.split("/")[0], file: "old/" + path },
			]),
		);
		writeFileSync(record, JSON.stringify({ hashes, sources }));
		const changed = "new home";
		writeFileSync(join(root, "dist/cloudsoup/index.html"), changed);
		assembleSite(root, out);
		assert.equal(
			readFileSync(join(out, "cloudsoup/index.html"), "utf8"),
			changed,
		);
		assert.deepEqual(JSON.parse(readFileSync(record, "utf8")), {
			...hashes,
			"cloudsoup/index.html": createHash("sha256")
				.update(changed)
				.digest("hex"),
		});
	});

	it("refuses the CLI assembly while the destination is locked, leaving the published files and siblings intact", () => {
		const { root, out } = fixture();
		copyBuild(root);
		const first = runBuild(root, "site", `--out=${out}`);
		assert.equal(first.status, 0, first.stderr);
		const lock = `${out}.assembly-lock`;
		writeFileSync(lock, "", { flag: "wx" });
		const siblings = readdirSync(root).sort();
		const published = () =>
			Object.fromEntries(
				readdirSync(out, { recursive: true, withFileTypes: true })
					.filter((entry) => entry.isFile())
					.map((entry) => {
						const file = join(entry.parentPath, entry.name);
						return [relative(out, file), readFileSync(file)];
					}),
			);
		const before = published();
		writeFileSync(join(root, "dist/cloudsoup/index.html"), "new home");

		const second = runBuild(root, "site", `--out=${out}`);
		assert.equal(second.status, 1, second.stdout + second.stderr);
		assert.equal(second.stdout, "");
		assert.match(second.stderr, /^site: .*assembly.*locked/);
		assert.ok(second.stderr.includes(out));
		assert.ok(second.stderr.includes(lock));
		assert.deepEqual(readdirSync(root).sort(), siblings);
		assert.equal(readFileSync(lock, "utf8"), "");
		assert.deepEqual(published(), before);
	});

	it("names the exact stale lock and allows assembly after the developer removes it", () => {
		const { root, out } = fixture();
		const lock = `${out}.assembly-lock`;
		writeFileSync(lock, "", { flag: "wx" });

		assert.throws(
			() => assembleSite(root, out),
			(error) => {
				assert.ok(error.message.includes(`remove ${lock}`));
				assert.match(error.message, /only if no assembly is running/);
				return true;
			},
		);
		assert.equal(existsSync(out), false);
		assert.ok(existsSync(lock));
		assert.equal(
			readdirSync(root).some((name) => name.startsWith(".site-")),
			false,
		);

		unlinkSync(lock);
		assert.match(
			assembleSite(root, out),
			/^site: 4 products, \d+ shared files, \d+ files total$/,
		);
		assert.equal(
			readFileSync(join(out, "cloudsoup/index.html"), "utf8"),
			"cloudsoup",
		);
		assert.equal(existsSync(lock), false);
	});

	it("refuses to replace unrelated files even with an older build record", () => {
		const { root, out } = fixture();
		assembleSite(root, out);
		const record = join(out, ".ctales-build.json");
		const hashes = JSON.parse(readFileSync(record, "utf8"));
		const legacy = JSON.stringify({ hashes, sources: {} });
		writeFileSync(record, legacy);
		const note = join(out, "keep.txt");
		writeFileSync(note, "keep");
		assert.throws(
			() => assembleSite(root, out),
			/files differ from the build inventory.*move the folder aside or remove it/,
		);
		assert.equal(readFileSync(note, "utf8"), "keep");
		assert.equal(readFileSync(record, "utf8"), legacy);
	});

	it("refuses an unrecognised or unreadable inventory and tells the developer how to proceed", () => {
		const { root, out } = fixture();
		assembleSite(root, out);
		const record = join(out, ".ctales-build.json");
		for (const bad of ["{}", "not JSON"]) {
			writeFileSync(record, bad);
			assert.throws(
				() => assembleSite(root, out),
				/output must be empty or contain a CTales build.*move the folder aside or remove it/,
			);
			assert.equal(readFileSync(record, "utf8"), bad);
			assert.equal(
				readFileSync(join(out, "cloudsoup/index.html"), "utf8"),
				"cloudsoup",
			);
		}
	});

	it("requires the local font a retained stylesheet names", () => {
		const { root, out } = fixture();
		const dist = join(root, "dist");
		writeFileSync(
			join(dist, "cloudsoup/index.html"),
			'<link rel="stylesheet" href="own.css">',
		);
		writeFileSync(
			join(dist, "cloudsoup/own.css"),
			"@font-face { src: url(own.woff2); }",
		);
		const font = join(dist, "cloudsoup/own.woff2");
		writeFileSync(font, "font bytes");
		assembleSite(root, out);
		assert.equal(
			readFileSync(join(out, "cloudsoup/own.woff2"), "utf8"),
			"font bytes",
		);
		unlinkSync(font);
		assert.throws(
			() => assembleSite(root, out),
			/missing local resource.*own\.woff2/,
		);
		assert.equal(
			readFileSync(join(out, "cloudsoup/own.woff2"), "utf8"),
			"font bytes",
		);
	});

	it("does not upload the assembly’s private inventory in the Pages workflow", () => {
		const { root } = fixture();
		const out = join(root, "dist");
		const workflow = readFileSync(
			new URL("../../../.github/workflows/pages.yml", import.meta.url),
			"utf8",
		);
		const afterBuild = workflow.split("- run: npm run check")[1];
		const [preparation, upload] = afterBuild.split(
			/- uses: actions\/upload-pages-artifact@v\d+/,
		);
		const uploadPath = upload.match(/^\s+path: (\S+)$/m)[1];
		copyBuild(root);
		copyFileSync(
			new URL("../../../package.json", import.meta.url),
			join(root, "package.json"),
		);
		assembleSite(root, out);
		assert.ok(existsSync(join(out, ".ctales-build.json")));
		for (const [, command] of preparation.matchAll(/^\s*- run: (.+)$/gm)) {
			const run = spawnSync(command, {
				shell: true,
				cwd: root,
				encoding: "utf8",
			});
			assert.equal(run.status, 0, run.stderr + run.stdout);
		}
		assert.equal(
			existsSync(join(root, uploadPath, ".ctales-build.json")),
			false,
		);
		assert.equal(
			readFileSync(join(root, uploadPath, "cloudsoup/index.html"), "utf8"),
			"cloudsoup",
		);
	});

	it("N036 assembly keeps both consumers of a shared asset and removes an obsolete page", () => {
		const { root, out } = fixture();
		copyBuild(root);
		copySourceFolder("src/shared/locales", join(root, "src/shared/locales"));
		for (const folder of ["scripts/lib", "scripts/check/weight"]) {
			cpSync(
				new URL("../../../" + folder, import.meta.url),
				join(root, folder),
				{ recursive: true },
			);
		}
		mkdirSync(join(root, "scripts/check"), { recursive: true });
		copyFileSync(
			new URL("../../../scripts/check/html.mjs", import.meta.url),
			join(root, "scripts/check/html.mjs"),
		);
		const asset = "shared/logos/mark.svg";
		const mark =
			'<svg xmlns="http://www.w3.org/2000/svg"><title>Mark</title></svg>';
		const consumers = ["cloudforest", "cloudsoup"];
		const page = `<img src="../${asset}" alt="Mark">`;
		for (const product of consumers) {
			const dist = join(root, "dist");
			writeFileSync(join(dist, asset), mark);
			writeFileSync(join(dist, product, "index.html"), page);
		}
		const retired = "cloudforest/retired.html";
		const standalone = join(root, "dist", retired);
		writeFileSync(standalone, "<p>Retired</p>");

		const first = runBuild(root, "site", `--out=${out}`);
		assert.equal(first.status, 0, first.stderr);
		assert.ok(existsSync(join(out, retired)));
		unlinkSync(standalone);
		const second = runBuild(root, "site", `--out=${out}`);
		assert.equal(second.status, 0, second.stderr);
		assert.match(
			second.stdout,
			/^site: 4 products, \d+ shared files, \d+ files total/m,
		);
		assert.equal(existsSync(join(out, retired)), false);
		assert.equal(readFileSync(join(out, asset), "utf8"), mark);
		for (const product of consumers)
			assert.equal(
				readFileSync(join(out, product, "index.html"), "utf8"),
				page,
			);
	});

	it("copies the four product trees and the union of their shared files once", () => {
		const { root, out } = fixture();
		const bytes = Buffer.from([0, 128, 255]);
		for (const _product of products)
			writeFileSync(join(root, "dist/shared/fonts/shared.woff2"), bytes);
		assembleSite(root, out);
		assert.deepEqual(
			readdirSync(out).sort(),
			[
				...products,
				"index.html",
				"shared",
				".ctales-build.json",
				"robots.txt",
			].sort(),
		);
		for (const product of products) {
			assert.equal(
				readFileSync(join(out, product, "index.html"), "utf8"),
				product === "cloudballoon"
					? product + inlineCatalogue({ storage: ["one", "two"] })
					: product,
			);
			assert.equal(
				readFileSync(join(out, product, "parts/data.js"), "utf8"),
				product === "cloudballoon" ? part : "nested part",
			);
			assert.equal(
				readFileSync(join(out, "shared/logos", product + ".svg"), "utf8"),
				product,
			);
		}
		assert.deepEqual(
			readFileSync(join(out, "shared/fonts/shared.woff2")),
			bytes,
		);
	});

	it("writes the crawler rules at the root with the same bytes on repeat assembly", () => {
		const { root, out } = fixture();
		for (const build of [1, 2]) {
			assembleSite(root, out);
			assert.equal(
				readFileSync(join(out, "robots.txt"), "utf8"),
				ROBOTS,
				"assembly " + build,
			);
		}
		const html = readFileSync(join(out, "index.html"), "utf8");
		assert.match(
			html,
			/<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">/,
		);
		assert.match(html, /<meta name="FirstBot" content="index, follow">/);
		assert.match(html, /<meta name="SecondBot" content="index, follow">/);
	});

	it("reports the same delivered file bytes for a product and a custom export", () => {
		const { root, out } = fixture();
		cpSync(
			new URL("../../../scripts/", import.meta.url),
			join(root, "scripts"),
			{ recursive: true },
		);
		copyFixtureFiles(root, ["src/shared/lib/escape.mjs"]);
		copySourceFolder("src/shared/locales", join(root, "src/shared/locales"));
		const forest = "src/cloudforest";
		const page = "cloudforest/index.html";
		const address = "cloudforest/packed.css";
		const source = `${forest}/source.css`;
		const html = '<link rel="stylesheet" href="packed.css">';
		const body = "body{color:green}";
		const header = "@layer cloud;\n";
		const section = `@layer cloud {\n${body}\n}\n`;
		writeFileSync(join(root, "LICENSE"), "Code licence");
		writeFileSync(join(root, "LICENSE-CONTENT"), "Content licence");
		writeFileSync(join(root, source), body);
		const entry = `${forest}/styles/app.css`;
		mkdirSync(join(root, forest, "styles"), { recursive: true });
		writeFileSync(join(root, entry), '@import "../source.css";');
		symlinkSync(
			new URL("../../../node_modules", import.meta.url),
			join(root, "node_modules"),
			"dir",
		);
		writeFileSync(
			join(root, forest, "pages/config.mjs"),
			pageSettingsSource({
				styles: { entry, layer: "cloud", out: address },
			}),
		);
		writeFileSync(join(root, "dist", page), html);
		for (const command of ["css", "dist"]) {
			const run = runBuild(root, command, "cloudforest");
			assert.equal(run.status, 0, run.stderr + run.stdout);
		}
		const inventory = (dist) => {
			const result = spawnSync(
				process.execPath,
				[
					join(root, "scripts/inventory/weight-by-kind.mjs"),
					join(dist, page),
					`--dist=${dist}`,
				],
				{ cwd: root, encoding: "utf8" },
			);
			assert.equal(result.status, 0, result.stderr);
			assert.ok(
				result.stdout.includes(
					`2 files including the page, ${Buffer.byteLength(html + header + section)} first-load bytes`,
				),
			);
			assert.ok(
				result.stdout
					.split("\n")
					.includes(
						`stylesheet\t${Buffer.byteLength(header + section)}\t${address}`,
					),
			);
			return result.stdout;
		};
		const standalone = inventory(join(root, "dist"));
		const assembly = join(root, "assembled-probe");
		for (const destination of [out, assembly]) {
			const run = runBuild(root, "site", `--out=${destination}`);
			assert.equal(run.status, 0, run.stderr + run.stdout);
			assert.equal(
				readFileSync(join(destination, address), "utf8"),
				header + section,
			);
			assert.equal(inventory(destination), standalone);
		}
	});

	it("a plain distribution writes the page and its dependencies without a delivery record", () => {
		const product = "cloudsoup";
		const app = `src/${product}`;
		const page = `${product}/index.html`;
		const asset = `${product}/owl.svg`;
		const html = '<img src="owl.svg" alt="Owl">';
		const owl = '<svg xmlns="http://www.w3.org/2000/svg"/>';
		const root = makeTree({
			[`${app}/pages/config.mjs`]: {},
			[`dist/${page}`]: html,
			[`${app}/owl.svg`]: owl,
			LICENSE: "Code licence",
			"LICENSE-CONTENT": "Content licence",
		});
		copyBuild(root);
		assert.equal(existsSync(join(root, ".cache/build-records")), false);
		const run = runBuild(root, "dist", product);
		assert.equal(run.status, 0, run.stderr + run.stdout);
		const dist = join(root, "dist");
		assert.equal(readFileSync(join(dist, page), "utf8"), html);
		assert.equal(readFileSync(join(dist, asset), "utf8"), owl);
		assert.deepEqual(
			readdirSync(dist, { recursive: true, withFileTypes: true })
				.filter((entry) => entry.isFile())
				.map((entry) => relative(dist, join(entry.parentPath, entry.name)))
				.sort(),
			[page, asset, "shared/LICENSE", "shared/LICENSE-CONTENT"].sort(),
		);
		assert.equal(existsSync(join(root, ".cache/build-records")), false);
	});

	it("assembly writes only the existing hash inventory without delivery sources", () => {
		const { root, out } = fixture();
		assembleSite(root, out);
		assert.equal(
			readFileSync(join(out, "cloudsoup/index.html"), "utf8"),
			"cloudsoup",
		);
		const inventory = ".ctales-build.json";
		const files = readdirSync(out, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) => relative(out, join(entry.parentPath, entry.name)))
			.filter((file) => file !== inventory);
		const expected = Object.fromEntries(
			files.map((file) => [
				file,
				createHash("sha256")
					.update(readFileSync(join(out, file)))
					.digest("hex"),
			]),
		);
		assert.deepEqual(
			JSON.parse(readFileSync(join(out, inventory), "utf8")),
			expected,
		);
		assert.equal(existsSync(join(root, ".cache/build-records")), false);
	});

	it("assembly ignores a stale delivery record beside the standalone distributions", () => {
		const { root, out } = fixture();
		assembleSite(root, out);
		assert.equal(
			readFileSync(join(out, "cloudsoup/index.html"), "utf8"),
			"cloudsoup",
		);
		const folder = join(root, ".cache/build-records");
		mkdirSync(folder, { recursive: true });
		const stale = join(folder, "cloudsoup.json");
		const corrupt = "not JSON";
		writeFileSync(stale, corrupt);
		assert.equal(readFileSync(stale, "utf8"), corrupt);
		assembleSite(root, out);
		assert.equal(
			readFileSync(join(out, "cloudsoup/index.html"), "utf8"),
			"cloudsoup",
		);
		assert.equal(readFileSync(stale, "utf8"), corrupt);
	});

	it("the common page writer refuses crawler metadata authored by a page", () => {
		const html =
			'<html><head>\n<meta charset="utf-8">\n<meta name="robots" content="noindex"></head><body></body></html>';
		assert.throws(
			() => addRobotsMeta(html, ["FirstBot"]),
			/already present outside the family template/,
		);
	});

	it("refreshes immediately and links by the same file-relative address with the product name", () => {
		const { root, out } = fixture();
		assembleSite(root, out);
		const index = join(out, "index.html");
		const html = readFileSync(index, "utf8");
		const href = html.match(/<a href="([^"]+)">Cloud Soup<\/a>/)?.[1];
		assert.equal(href, "cloudsoup/index.html");
		assert.match(
			html,
			/<meta http-equiv="refresh" content="0;\s*url=cloudsoup\/index\.html">/i,
		);
		assert.equal(
			readFileSync(new URL(href, pathToFileURL(index)), "utf8"),
			"cloudsoup",
		);
	});

	it("refuses changed shared bytes in the publication and leaves an earlier export intact", () => {
		const { root, out } = fixture();
		const dist = join(root, "dist");
		assembleSite(root, dist);
		assembleSite(root, out);
		writeFileSync(join(dist, "shared/fonts/shared.woff2"), "different");
		assert.throws(
			() => assembleSite(root, out),
			/files differ from the build inventory/,
		);
		assert.equal(
			readFileSync(join(out, "shared/fonts/shared.woff2"), "utf8"),
			"same",
		);
	});

	it("default assembly leaves the product and shared files in place", () => {
		const { root } = fixture();
		const dist = join(root, "dist");
		const paths = ["cloudsoup/index.html", "shared/fonts/shared.woff2"];
		const before = paths.map((path) => statSync(join(dist, path)).ino);
		assembleSite(root, dist);
		assert.deepEqual(
			paths.map((path) => statSync(join(dist, path)).ino),
			before,
		);
		assert.equal(existsSync(join(root, "src/apps")), false);
		assert.ok(existsSync(join(dist, ".ctales-build.json")));
	});

	it("a product rebuild marks the publication stale and refuses an export until the whole site is rebuilt", () => {
		const { root, out } = fixture();
		const dist = join(root, "dist");
		assembleSite(root, dist);
		copyBuild(root);
		writeFileSync(
			join(root, "src/cloudsoup/pages/render-pages.mjs"),
			'console.log("product rendered");',
		);
		for (const stage of ["css", "dist"])
			writeFileSync(
				join(root, "scripts/build", stage + ".mjs"),
				'console.log("built");',
			);
		const run = runBuild(root, "build", "cloudsoup");
		assert.equal(run.status, 0, run.stdout + run.stderr);
		assert.equal(
			JSON.parse(readFileSync(join(dist, ".ctales-build.json"), "utf8")).stale,
			true,
		);
		assert.throws(
			() => assembleSite(root, dist),
			/shared resources may be stale/,
		);
		assert.throws(
			() => assembleSite(root, out),
			/shared resources may be stale/,
		);
		assert.equal(existsSync(out), false);
	});

	it("drops a retired file on rebuild and refuses a missing product home", () => {
		const { root, out } = fixture();
		assembleSite(root, out);
		unlinkSync(join(root, "dist/cloudforest/parts/data.js"));
		assembleSite(root, out);
		assert.equal(existsSync(join(out, "cloudforest/parts/data.js")), false);
		unlinkSync(join(root, "dist/cloudforest/index.html"));
		assert.throws(() => assembleSite(root, out), /cloudforest.*index\.html/);
		assert.equal(
			readFileSync(join(out, "cloudforest/index.html"), "utf8"),
			"cloudforest",
		);
	});

	it("refuses a missing declared part and keeps the previous publication", () => {
		const { root, out } = fixture();
		assembleSite(root, out);
		unlinkSync(join(root, "dist/cloudballoon/parts/data.js"));
		assert.throws(
			() => assembleSite(root, out),
			/missing.*cloudballoon\/parts\/data\.js/,
		);
		assert.equal(
			readFileSync(join(out, "cloudballoon/parts/data.js"), "utf8"),
			part,
		);
	});

	for (const index of ["parts.js", "parts.json"]) {
		it(`refuses a missing loader index (${index}) and keeps the previous publication`, () => {
			const { root, out } = fixture();
			assembleSite(root, out);
			unlinkSync(join(root, balloon, "parts", index));
			assert.throws(
				() => assembleSite(root, out),
				new RegExp(`parts/${index}`),
			);
			assert.ok(existsSync(join(out, "cloudballoon/parts", index)));
		});
	}

	it("refuses a missing part named by the loader index", () => {
		const { root, out } = fixture();
		const missing = [{ ...parts[0], file: "absent.js" }];
		writeFileSync(
			join(root, balloon, "parts/parts.json"),
			JSON.stringify({ parts: missing }),
		);
		writeFileSync(
			join(root, balloon, "parts/parts.js"),
			renderListScript(missing),
		);
		assert.throws(() => assembleSite(root, out), /parts\/absent\.js/);
		assert.equal(existsSync(out), false);
	});

	it("refuses a part that the loader index names but that does not parse", () => {
		const { root, out } = fixture();
		writeFileSync(join(root, balloon, "parts/data.js"), "invalid JavaScript(");
		assert.throws(
			() => assembleSite(root, out),
			/parts\/parts\.json: part data: its script throws/,
		);
		assert.equal(existsSync(out), false);
	});

	for (const [kind, file] of [
		["scripts", "balloon.js"],
		["styles", "balloon.css"],
	]) {
		it(`refuses a missing declared output for ${kind}`, () => {
			const { root, out } = fixture();
			const path = join(root, "src/cloudballoon/pages/config.mjs");
			const manifest = pageSettingsForFixture();
			writeFileSync(
				path,
				pageSettingsSource({
					...manifest,
					[kind]: { out: `cloudballoon/${file}` },
				}),
			);
			assert.throws(() => assembleSite(root, out), new RegExp(file));
			assert.equal(existsSync(out), false);
		});
	}

	it("refuses a missing local page dependency", () => {
		const { root, out } = fixture();
		writeFileSync(
			join(root, balloon, "index.html"),
			'<script src="sound.js"></script>',
		);
		assert.throws(() => assembleSite(root, out), /cloudballoon\/sound\.js/);
		assert.equal(existsSync(out), false);
	});

	for (const ids of [
		["one", "wrong"],
		["two", "one"],
	]) {
		it(`refuses altered inline membership (${ids.join(", ")}) before replacing the publication`, () => {
			const { root, out } = fixture();
			assert.equal(runCheck("balloon-catalogue", root).code, 0);
			assembleSite(root, out);
			const published = readFileSync(
				join(out, "cloudballoon/index.html"),
				"utf8",
			);
			writeFileSync(
				join(root, balloon, "index.html"),
				inlineCatalogue({ storage: ids }),
			);
			const check = runCheck("balloon-catalogue", root);
			assert.equal(check.code, 1);
			assert.match(
				check.lines.join("\n"),
				/inline catalogue: storage: question/,
			);
			assert.throws(() => assembleSite(root, out), /catalogue.*storage/);
			assert.equal(
				readFileSync(join(out, "cloudballoon/index.html"), "utf8"),
				published,
			);
		});
	}

	it("refuses an inline base64 catalogue the browser cannot decode", () => {
		const { root, out } = fixture();
		const html = inlineCatalogue({ storage: ["one", "two"] }).replace(
			'"areaIds":"',
			'"areaIds":"!',
		);
		writeFileSync(join(root, balloon, "index.html"), html);
		assert.equal(runCheck("balloon-catalogue", root).code, 1);
		assert.throws(() => assembleSite(root, out), /inline catalogue/);
	});

	it("refuses a missing declared page before publishing", () => {
		const { root, out } = fixture();
		unlinkSync(join(root, "dist/cloudforest/deck.html"));
		assert.throws(
			() => assembleSite(root, out),
			/missing.*cloudforest\/deck\.html/,
		);
		assert.equal(existsSync(out), false);
	});

	for (const [label, plant] of [
		[
			"an extra file",
			(out) => writeFileSync(join(out, "cloudsoup/notes.txt"), "keep"),
		],
		[
			"a replaced file",
			(out) => writeFileSync(join(out, "cloudsoup/index.html"), "keep"),
		],
		["an extra directory", (out) => mkdirSync(join(out, "extras"))],
		[
			"a symlink",
			(out, root) => symlinkSync(join(root, "src"), join(out, "extras")),
		],
	]) {
		it(`refuses ${label} inside an existing publication`, () => {
			const { root, out } = fixture();
			assembleSite(root, out);
			plant(out, root);
			const files = readdirSync(out, { recursive: true }).sort();
			const home = readFileSync(join(out, "cloudsoup/index.html"));
			assert.throws(
				() => assembleSite(root, out),
				/output must be empty or contain a CTales build/,
			);
			assert.deepEqual(readdirSync(out, { recursive: true }).sort(), files);
			assert.deepEqual(readFileSync(join(out, "cloudsoup/index.html")), home);
		});
	}

	it("leaves an unrelated destination and the app inputs intact", () => {
		const { root } = fixture();
		const elsewhere = makeTree({ "keep.txt": "keep" });
		assert.throws(
			() => assembleSite(root, elsewhere),
			/output must be empty or contain a CTales build/,
		);
		assert.equal(readFileSync(join(elsewhere, "keep.txt"), "utf8"), "keep");
		const dist = join(root, "dist");
		assert.throws(
			() => assembleSite(root, join(dist, "copy")),
			/output overlaps/,
		);
		assert.equal(existsSync(join(dist, "copy")), false);
	});
});
