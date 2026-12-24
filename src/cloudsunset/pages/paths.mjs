// Where Cloud Sunset's build reads and writes: the app and its domains, the shared folder, the built
// site, and the address the page gives the shared files.
import { basename, join, resolve } from "node:path";
import { PAGE_CONFIG } from "./config.mjs";
import {
	readDataFolder,
	CROSS_PRODUCT_ROOT as CROSS_PRODUCT_SOURCE_FOLDER,
} from "../../shared/build/places.mjs";

const sourceRoot = resolve(import.meta.dirname, "../../..");
const siteSourceFolder = resolve(import.meta.dirname, "..");
const DATA_FOLDER = join(sourceRoot, readDataFolder(), "cloudsunset");
const configFolder = join(siteSourceFolder, "config");
const localesFolder = join(siteSourceFolder, "locales");
const assets = join(siteSourceFolder, "assets");
const drawingsFolder = join(assets, "drawings");
const outputFolder = join(sourceRoot, "dist");
const PRODUCT_ID = "cloudsunset"; // the page's folder under dist/
const CROSS_PRODUCT_ADDRESS = "../shared/"; // the shared files, addressed from the page

const scriptFile = basename(PAGE_CONFIG.scripts.out);
const stylesheetFile = basename(PAGE_CONFIG.styles.out);

export {
	scriptFile,
	stylesheetFile,
	sourceRoot as SOURCE_ROOT,
	configFolder,
	DATA_FOLDER,
	outputFolder as OUTPUT_FOLDER,
	drawingsFolder,
	CROSS_PRODUCT_ADDRESS,
	CROSS_PRODUCT_SOURCE_FOLDER,
	localesFolder,
	PRODUCT_ID,
};
