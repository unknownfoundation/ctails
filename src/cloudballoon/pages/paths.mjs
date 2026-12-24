// Where the build reads and writes, and the addresses the page writes. The page is cloudballoon/index.html under the
// site's built root (dist/), which holds the page and every file it loads (scripts/build/distribution/distribution.mjs copies them).
import { basename, join, resolve } from "node:path";
import { PAGE_CONFIG } from "./config.mjs";

const sourceRoot = resolve(import.meta.dirname, "../../..");
const siteSourceFolder = resolve(import.meta.dirname, "..");
const PRODUCT_ID = "cloudballoon"; // the page's folder under dist/
const outputFolder = join(sourceRoot, "dist", PRODUCT_ID);
const CROSS_PRODUCT_ADDRESS = "../shared/"; // the shared files, addressed from the page
const ICON_ADDRESS = CROSS_PRODUCT_ADDRESS + "icons/";
const LOGO_ADDRESS = CROSS_PRODUCT_ADDRESS + "logos/cloud-balloon.svg";

const scriptFile = basename(PAGE_CONFIG.scripts.out);
const stylesheetFile = basename(PAGE_CONFIG.styles.out);

export {
	scriptFile,
	stylesheetFile,
	sourceRoot as SOURCE_ROOT,
	siteSourceFolder,
	PRODUCT_ID,
	outputFolder as OUTPUT_FOLDER,
	CROSS_PRODUCT_ADDRESS,
	ICON_ADDRESS,
	LOGO_ADDRESS,
};
