// Where the build reads and writes, and the addresses the page writes. The page is cloudballoon/index.html under the
// site's built root (dist/), which holds the page and every file it loads (scripts/build/distribution/distribution.mjs copies them).

import { basename, join, resolve } from "node:path";
import { FAMILY_ADDRESS } from "../../shared/build/places.mjs";
import { ROOT } from "../../shared/build/source-files.mjs";
import { PRODUCT_ID } from "../consts/quiz-vocabulary.mjs";
import { PAGE_CONFIG } from "./config.mjs";

const sourceRoot = ROOT;

const siteSourceFolder = resolve(import.meta.dirname, "..");

const outputFolder = join(sourceRoot, "dist", PRODUCT_ID);

const ICON_ADDRESS = `${FAMILY_ADDRESS}icons/`;

const LOGO_ADDRESS = `${FAMILY_ADDRESS}logos/cloud-balloon.svg`;

const scriptFile = basename(PAGE_CONFIG.scripts.out);

const stylesheetFile = basename(PAGE_CONFIG.styles.out);

const soundFile = PAGE_CONFIG.dist.sound;

export {
	ICON_ADDRESS,
	LOGO_ADDRESS,
	outputFolder as OUTPUT_FOLDER,
	scriptFile,
	siteSourceFolder,
	soundFile,
	sourceRoot as SOURCE_ROOT,
	stylesheetFile,
};
