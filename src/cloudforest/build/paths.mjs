// Where the build reads and writes, and the addresses the pages write.
import { basename, join, resolve } from "node:path";
import { PAGE_CONFIG } from "./config.mjs";
import {
	FAMILY_ADDRESS,
	FAMILY_SOURCE_PATH,
} from "../../shared/build/places.mjs";

const REPOSITORY_ROOT = resolve(import.meta.dirname, "../../..");
const siteSourceFolder = resolve(import.meta.dirname, "..");
const PAGE = "cloudforest"; // the pages' folder under dist/
const PAGE_DIR = join(REPOSITORY_ROOT, "dist", PAGE);
const icons = FAMILY_ADDRESS + "icons/";
const portraits = FAMILY_ADDRESS + "animals/";
const LOGO = FAMILY_ADDRESS + "logos/cloud-forest.svg";

const SCRIPT_FILE = basename(PAGE_CONFIG.scripts.out);
const STYLESHEET_FILE = basename(PAGE_CONFIG.styles.out);

export {
	SCRIPT_FILE,
	STYLESHEET_FILE,
	REPOSITORY_ROOT,
	siteSourceFolder,
	PAGE,
	PAGE_DIR,
	FAMILY_SOURCE_PATH,
	icons,
	portraits,
	LOGO,
};
