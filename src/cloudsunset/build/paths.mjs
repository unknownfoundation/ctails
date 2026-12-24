// Where Cloud Sunset's build reads and writes: the app and its domains, the shared folder, the built
// site, and the address the page gives the shared files.

import { basename, join, resolve } from "node:path";
import { PAGE_CONFIG } from "./config.mjs";

const sourceRoot = resolve(import.meta.dirname, "../../..");

const siteSourceFolder = resolve(import.meta.dirname, "..");

const configFolder = join(siteSourceFolder, "config");

const localesFolder = join(siteSourceFolder, "locales");

const assets = join(siteSourceFolder, "assets");

const drawingsFolder = join(assets, "drawings");

const outputFolder = join(sourceRoot, "dist");

const scriptFile = basename(PAGE_CONFIG.scripts.out);

const stylesheetFile = basename(PAGE_CONFIG.styles.out);

export {
	configFolder,
	drawingsFolder,
	localesFolder,
	outputFolder as OUTPUT_FOLDER,
	scriptFile,
	sourceRoot as SOURCE_ROOT,
	stylesheetFile,
};
