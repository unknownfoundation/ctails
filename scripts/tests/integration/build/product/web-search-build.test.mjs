// Exercise the family switch through each build and compare the complete public output byte for byte.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import { WEB_SEARCH_CONFIG_PATH } from "../../../../check/web-search-links/settings.mjs";
import { builtFiles } from "../../../../shared/build-comparison/build-reference.mjs";
import {
	buildArchive,
	buildSiteArchive,
	PRODUCTS,
	runSite,
} from "../../../../shared/testing/fixtures/site-archive.mjs";

const BUILD_STAMP_PATTERN = /2026-10-12 · abcde12/;

const snapshot = (root) => {
	return new Map(
		builtFiles(join(root, "dist")).map((path) => [
			path,
			readFileSync(join(root, "dist", path)),
		]),
	);
};

const buildProducts = (root) => {
	for (const site of PRODUCTS) buildArchive(root, site);
};

it("builds the public sites with controlled build inputs", async (t) => {
	const root = buildSiteArchive(t);
	const previous = { ...process.env };
	t.after(() => {
		for (const key of [
			"NODE_OPTIONS",
			"SITE_BUILD_DATE",
			"SITE_BUILD_COMMIT",
			"TEST_BUILD_CLOCK",
		]) {
			if (previous[key] === undefined) delete process.env[key];
			else process.env[key] = previous[key];
		}
	});
	const clockFile = join(root, "build-clock.mjs");
	writeFileSync(
		clockFile,
		`
        const NativeDate=Date;
        const now=NativeDate.parse(process.env.TEST_BUILD_CLOCK);
        globalThis.Date=class extends NativeDate {
            constructor(...args){ super(...(args.length?args:[now])); }
            static now(){return now;}
        };
    `,
	);
	process.env.NODE_OPTIONS = [previous.NODE_OPTIONS, `--import=${clockFile}`]
		.filter(Boolean)
		.join(" ");
	process.env.SITE_BUILD_DATE = "2026-10-12";
	process.env.SITE_BUILD_COMMIT = "abcde123456";
	await t.test(
		"two builds with the same inputs emit the same bytes",
		(test) => {
			process.env.TEST_BUILD_CLOCK = "2026-11-03T12:00:00Z";
			buildProducts(root);
			const first = snapshot(root);
			assert.ok(first.size > 0);
			for (const product of PRODUCTS)
				assert.match(
					first.get(`${product}/index.html`).toString(),
					BUILD_STAMP_PATTERN,
				);
			process.env.TEST_BUILD_CLOCK = "2026-12-04T12:00:00Z";
			buildProducts(root);
			const second = snapshot(root);
			assert.deepEqual([...second.keys()], [...first.keys()]);
			for (const [path, bytes] of second)
				assert.ok(
					bytes.equals(first.get(path)),
					`${path} emitted different bytes`,
				);
			test.diagnostic(
				`${second.size} public build files compared byte for byte`,
			);
		},
	);

	await t.test(
		"switching off Search the web removes it from every product",
		() => {
			const config = buildSourceFileReader(root).locate(WEB_SEARCH_CONFIG_PATH);
			const before = readFileSync(config, "utf8");
			const off = before.replace(
				"WEB_SEARCH_ENABLED = true",
				"WEB_SEARCH_ENABLED = false",
			);
			assert.notEqual(off, before, "the family switch starts on");
			writeFileSync(config, off);
			buildProducts(root);
			for (const site of PRODUCTS) {
				for (const check of ["web-search-links", "source-links"]) {
					const run = runSite(
						root,
						`scripts/check/${check}/${check}.mjs`,
						site,
					);
					assert.equal(run.status, 0, run.stdout + run.stderr);
				}
			}
		},
	);
});
