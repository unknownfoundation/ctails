// Where the build reads and writes, and the addresses the page writes. The page is cloudballoon/index.html under the
// site's built root (dist/), which holds the page and every file it loads (scripts/build/distribution/distribution.mjs copies them).
import { basename, join, resolve } from "node:path";
import { PAGE_CONFIG } from "./config.mjs";

const SOURCE_ROOT = resolve(import.meta.dirname, "../../..");
const SITE_SOURCE_FOLDER = resolve(import.meta.dirname, "..");
const PRODUCT_ID = "cloudballoon"; // the page's folder under dist/
const OUTPUT_FOLDER = join(SOURCE_ROOT, "dist", PRODUCT_ID);
const CROSS_PRODUCT_ADDRESS = "../shared/"; // the shared files, addressed from the page
const ICON_ADDRESS = CROSS_PRODUCT_ADDRESS + "icons/";
const LOGO_ADDRESS = CROSS_PRODUCT_ADDRESS + "logos/cloud-balloon.svg";
const HOME_ADDRESS = "index.html";

const SCRIPT_FILE = basename(PAGE_CONFIG.scripts.out);
const STYLESHEET_FILE = basename(PAGE_CONFIG.styles.out);

export {
	SCRIPT_FILE,
	STYLESHEET_FILE,
	SOURCE_ROOT,
	SITE_SOURCE_FOLDER,
	PRODUCT_ID,
	OUTPUT_FOLDER,
	CROSS_PRODUCT_ADDRESS,
	ICON_ADDRESS,
	LOGO_ADDRESS,
	HOME_ADDRESS,
};
