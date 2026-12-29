// Builds the sites for review, writes a menu page of their registered states beside them and serves both on this machine.
// Usage: [<site>] [--port=<port>]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { listProductsInBarOrder } from "../../src/shared/build/places.mjs";
import { ROOT } from "../../src/shared/build/source-files.mjs";
import { startLocalPreview } from "../serve/local-server/local-server.mjs";
import { REPORT_FOLDERS } from "../shared/config/report-folders.mjs";
import { REPOSITORY_LAYOUT } from "../shared/config/repository-layout.mjs";
import { writeProblemLine } from "../shared/repository/output-lines.mjs";
import { buildReviewSites } from "./build-review-sites.mjs";
import { listTitledSites, readSiteMenu } from "./read-site-menu.mjs";
import { renderMenuPage } from "./render-menu-page.mjs";

export const resolveMenuSites = (requested, { products, titledSites }) => {
	const offer = titledSites.join(", ");
	if (requested === undefined) return titledSites;
	if (!products.includes(requested))
		throw new Error(`no site is named ${requested}; name one of: ${offer}`);
	if (!titledSites.includes(requested))
		throw new Error(
			`${requested} gives no state a choice in its page registry; name one of: ${offer}`,
		);

	return [requested];
};

export const renderSoundPage = (page) =>
	page.replace(
		"<head>",
		'<head><script>Object.defineProperty(window,"localStorage",{value:null})</script>',
	);
const runDesignSystem = (args) => {
	const {
		values: { port },
		positionals: [site, ...extra],
	} = parseArgs({
		args,
		allowPositionals: true,
		options: { port: { type: "string" } },
	});
	if (extra.length) throw new Error("name one site, or none for every site");
	const menus = resolveMenuSites(site, {
		products: listProductsInBarOrder(),
		titledSites: listTitledSites(),
	}).map(readSiteMenu);
	const root = join(ROOT, REPORT_FOLDERS.designSystem);
	buildReviewSites(
		menus.map((menu) => menu.site),
		{ root: ROOT, dist: join(root, REPOSITORY_LAYOUT.distributionFolder) },
	);
	for (const menu of menus) {
		if (!menu.sounds.length) continue;
		const address = menu.soundAddress.split("?")[0];
		const page = readFileSync(
			join(root, REPOSITORY_LAYOUT.distributionFolder, address),
			"utf8",
		);
		// The player starts with its normal unsaved preference in a document without storage.
		menu.soundAddress = `${menu.site}/sound.html`;
		writeFileSync(
			join(root, REPOSITORY_LAYOUT.distributionFolder, menu.soundAddress),
			renderSoundPage(page),
		);
	}
	writeFileSync(
		join(root, REPOSITORY_LAYOUT.assembledLanding),
		renderMenuPage(menus),
	);

	return startLocalPreview(port === undefined ? [] : [`--port=${port}`], {
		root,
	});
};

if (import.meta.main) {
	try {
		const status = runDesignSystem(process.argv.slice(2));
		if (status) process.exitCode = status;
	} catch (error) {
		writeProblemLine(`design-system: ${error.message}`);
		process.exitCode = 1;
	}
}
