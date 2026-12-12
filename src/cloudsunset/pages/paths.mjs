// Where Cloud Sunset's build reads and writes: the app and its domains, the shared folder, the built
// site, and the address the page gives the shared files.
import { basename, join, resolve } from "node:path";
import { PAGE_CONFIG } from "./config.mjs";
import {
	DATA_FOLDER as DATA_DIRECTORY,
	CROSS_PRODUCT_ROOT as CROSS_PRODUCT_SOURCE_FOLDER,
} from "../../../scripts/build/places.mjs";

const SOURCE_ROOT = resolve(import.meta.dirname, "../../..");
const APP = resolve(import.meta.dirname, "..");
const DATA_FOLDER = join(SOURCE_ROOT, DATA_DIRECTORY, "cloudsunset");
const CONFIG_FOLDER = join(APP, "config");
const LOCALES_FOLDER = join(APP, "locales");
const ASSETS = join(APP, "assets");
const DRAWINGS_FOLDER = join(ASSETS, "drawings");
const OUTPUT_FOLDER = join(SOURCE_ROOT, "dist");
const PRODUCT_ID = "cloudsunset"; // the page's folder under dist/
const CROSS_PRODUCT_ADDRESS = "../shared/"; // the shared files, addressed from the page

const SCRIPT_FILE = basename(PAGE_CONFIG.scripts.out);
const STYLESHEET_FILE = basename(PAGE_CONFIG.styles.out);

export {
	SCRIPT_FILE,
	STYLESHEET_FILE,
	SOURCE_ROOT,
	CONFIG_FOLDER,
	DATA_FOLDER,
	OUTPUT_FOLDER,
	DRAWINGS_FOLDER,
	CROSS_PRODUCT_ADDRESS,
	CROSS_PRODUCT_SOURCE_FOLDER,
	LOCALES_FOLDER,
	PRODUCT_ID,
};
