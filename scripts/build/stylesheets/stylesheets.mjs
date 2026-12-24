// Bundles a product's stylesheet into layered CSS and resolves its named media queries.
// Usage: <site>
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { DELIVERY } from "../site/settings.mjs";
import { BUNDLE_SETTINGS } from "../../shared/config/bundles.mjs";
import { buildStylesheetBundle } from "../../shared/delivery/build-stylesheet-bundle.mjs";

export const runStylesheetBuild = async (
	product,
	styles,
	{ bundle, publish },
) => {
	if (!styles)
		return {
			code: 2,
			line: "usage: node scripts/build/stylesheets/stylesheets.mjs <site>",
		};
	try {
		const { css, count } = await bundle(styles);
		publish(styles.out, css);
		return {
			code: 0,
			line: `css ${product}: ${count} sources in one layer → dist/${styles.out}, 0 faults`,
		};
	} catch (error) {
		return { code: 1, line: error.message };
	}
};

if (import.meta.main) {
	const product = process.argv[2];
	const styles = readSiteBuild(
		product,
		undefined,
		REPOSITORY_LAYOUT.distributionFolder,
	)?.styles;
	const report = await runStylesheetBuild(product, styles, {
		bundle: ({ entry, layer }) =>
			buildStylesheetBundle(ROOT, entry, {
				layer,
				stylesheetOptions: { registerLayer: true, bundle: BUNDLE_SETTINGS },
			}),
		publish: (out, css) => {
			const destination = join(ROOT, DELIVERY.folder, out);
			mkdirSync(dirname(destination), { recursive: true });
			writeFileSync(destination, css);
		},
	});

	(report.code === 0 ? writeOutputLine : writeProblemLine)(report.line);
	process.exitCode = report.code;
}
