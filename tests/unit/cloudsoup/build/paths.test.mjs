import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	listSourceEntries,
	resolveSourcePath,
} from "../../../../scripts/shared/testing/roots.mjs";
import {
	buildAreaPagePath,
	buildAwsIconPath,
	buildCardPagePath,
	buildRelativeAddress,
} from "../../../../src/cloudsoup/build/paths.mjs";

const TEXT_PATTERN = /\.m?js$/;

const APP = fileURLToPath(
	new URL("../../../../src/cloudsoup/", import.meta.url),
);

const CODE_FOLDERS = ["build", "components", "consts", "features", "lib"];

const walk = (folder) => {
	return listSourceEntries(folder).flatMap((entry) => {
		const { name } = entry;
		const path = join(folder, name);
		if (entry.isDirectory()) {
			return walk(path);
		}
		if (TEXT_PATTERN.test(name)) {
			return [path];
		}
		return [];
	});
};

it("write Cloud Sunset's page once, for every file that uses them", () => {
	const files = [
		...CODE_FOLDERS.flatMap((folder) => walk(join(APP, folder))),
		join(APP, "build/render-pages.mjs"),
	];
	const count = (pattern) =>
		files.flatMap((file) =>
			[...readFileSync(resolveSourcePath(file), "utf8").matchAll(pattern)].map(
				() => file,
			),
		);
	assert.equal(
		count(/cloudsunset\/\$\{pageFile\}|['`]cloudsunset\/index\.html['`]/g)
			.length,
		1,
	);
});

it("keeps a fragment within the current page and resolves other files from that page", () => {
	const card = buildCardPagePath("storage", "amazon-s3");
	assert.equal(card, "cloudsoup/storage/amazon-s3/index.html");
	assert.equal(buildAreaPagePath("storage"), "cloudsoup/storage/index.html");
	assert.equal(
		buildRelativeAddress(card, card, "comparison/current"),
		"#comparison_2f_current",
	);
	assert.equal(
		buildRelativeAddress(card, buildAreaPagePath("storage")),
		"../index.html",
	);
	assert.equal(
		buildAwsIconPath("Arch_Amazon-S3_64.svg"),
		"shared/icons/aws/Arch_Amazon-S3_64.svg",
	);
});
