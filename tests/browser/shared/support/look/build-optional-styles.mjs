import { FAMILY_FOLDER } from "../../../../../src/sites.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
	writeSourceFiles,
	buildPageSettingsSource,
} from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import {
	copyFixtureFiles,
	copySourceFolder,
} from "../../../../../scripts/shared/testing/roots.mjs";

const SITE = new URL("../../../../../", import.meta.url);

const FAMILY_SOURCE_PATH = new URL(`${FAMILY_FOLDER}/`, SITE);

const OPTIONAL_STYLES = [
	"src/shared/tokens/scale.tokens.mjs",
	"src/shared/tokens/soup-palette.tokens.mjs",
	"src/shared/tokens/balloon-palette.tokens.mjs",
	"src/shared/tokens/forest-palette.tokens.mjs",
	"src/shared/tokens/sunset-palette.tokens.mjs",
	"src/shared/tokens/palette-variants.tokens.mjs",
	"src/shared/tokens/components.tokens.mjs",
	"src/shared/tokens/navigation.tokens.mjs",
	"src/shared/styles/surfaces.css",
	"src/shared/navigation/site-bar.tokens.mjs",
	"src/shared/navigation/site-bar.css",
	"src/shared/controls/button.css",
	"src/shared/styles/motion.css",
	"src/shared/tokens/interaction.tokens.mjs",
	"src/shared/windows/sheet-shapes.css",
	"src/shared/sources/source-links.css",
	"src/shared/navigation/foot.tokens.mjs",
	"src/shared/navigation/foot.css",
];

export const buildOptionalStyles = (folder) => {
	const app = join(folder, "src", "fixture");
	mkdirSync(app, { recursive: true });
	copySourceFolder(FAMILY_SOURCE_PATH, join(folder, FAMILY_FOLDER));
	const builder = join(folder, "scripts/build/stylesheets/stylesheets.mjs");
	copyFixtureFiles(folder, [
		"scripts/build/stylesheets/stylesheets.mjs",
		"scripts/shared/delivery/build-stylesheet-bundle.mjs",
		"scripts/build/site/settings.mjs",
		"scripts/shared/config/bundles.mjs",
		"scripts/shared/config/product-features.mjs",
		"scripts/shared/repository/build-product-feature-reader.mjs",
		"scripts/shared/config/repository-layout.mjs",
	]);
	symlinkSync(
		new URL("node_modules", SITE),
		join(folder, "node_modules"),
		"dir",
	);
	mkdirSync(join(app, "styles"), { recursive: true });
	writeFileSync(
		join(app, "styles/app.css"),
		OPTIONAL_STYLES.map(
			(file) => `@import "../../${file.slice("src/".length)}";`,
		).join("\n"),
	);
	mkdirSync(join(app, "build"), { recursive: true });
	writeFileSync(
		join(app, "build/config.mjs"),
		buildPageSettingsSource({
			styles: {
				out: "fixture/optional.css",
				layer: "cloud",
				entry: "src/fixture/styles/app.css",
			},
		}),
	);
	writeSourceFiles(folder);
	const result = spawnSync(process.execPath, [builder, "fixture"], {
		encoding: "utf8",
	});
	assert.equal(result.status, 0, result.stderr);
	return pathToFileURL(join(folder, "dist/fixture/optional.css")).href;
};
