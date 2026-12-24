// Where the build reads and writes, and the addresses the pages write.

import { basename, join, resolve } from "node:path";
import { FAMILY_ADDRESS } from "../../shared/build/places.mjs";
import { ICON_DIRECTORY } from "../../shared/consts/icon-paths.mjs";
import { HOME_PAGE } from "../consts/resource-addresses.mjs";
import { PAGE_CONFIG } from "./config.mjs";

const REPOSITORY_ROOT = resolve(import.meta.dirname, "../../..");

const siteSourceFolder = resolve(import.meta.dirname, "..");

const PRODUCT_ID = "cloudforest"; // the pages' folder under dist/

export const HOME_ADDRESS = `${PRODUCT_ID}/${HOME_PAGE}`;

const PAGE_DIR = join(REPOSITORY_ROOT, "dist", PRODUCT_ID);

const icons = `${FAMILY_ADDRESS}${ICON_DIRECTORY}/`;

const LOGO = `${FAMILY_ADDRESS}logos/cloud-forest.svg`;

const SCRIPT_FILE = basename(PAGE_CONFIG.scripts.out);

const STYLESHEET_FILE = basename(PAGE_CONFIG.styles.out);

// The registered rules pages use the game's own published name.
export const resolveRulesFileName = (game) => `rules-${game}.html`;

export {
	icons,
	LOGO,
	PAGE_DIR,
	PRODUCT_ID,
	REPOSITORY_ROOT,
	SCRIPT_FILE,
	STYLESHEET_FILE,
	siteSourceFolder,
};
