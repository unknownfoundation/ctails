// Where the build reads and writes, and the addresses the pages write. The pages are cloudforest/index.html and
// cloudforest/deck.html under the site's built root (dist/), which holds them and every file they load
// (scripts/build/distribution/distribution.mjs copies them).
import { basename, join, resolve } from "node:path";
import { PAGE_CONFIG } from "./config.mjs";
import { CROSS_PRODUCT_ROOT } from "../../shared/build/places.mjs";

const SOURCE_ROOT = resolve(import.meta.dirname, "../../..");
const APP = resolve(import.meta.dirname, "..");
const PAGE = "cloudforest"; // the pages' folder under dist/
const PAGE_DIR = join(SOURCE_ROOT, "dist", PAGE);
const CROSS_PRODUCT_ADDRESS = "../shared/"; // the shared files, addressed from the pages
const ICONS = CROSS_PRODUCT_ADDRESS + "icons/";
const PORTRAITS = CROSS_PRODUCT_ADDRESS + "animals/";
const LOGO = CROSS_PRODUCT_ADDRESS + "logos/cloud-forest.svg";

const SCRIPT_FILE = basename(PAGE_CONFIG.scripts.out);
const STYLESHEET_FILE = basename(PAGE_CONFIG.styles.out);

export {
	SCRIPT_FILE,
	STYLESHEET_FILE,
	SOURCE_ROOT,
	APP,
	PAGE,
	PAGE_DIR,
	CROSS_PRODUCT_ROOT,
	CROSS_PRODUCT_ADDRESS,
	ICONS,
	PORTRAITS,
	LOGO,
};
