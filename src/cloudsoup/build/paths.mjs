// Where the build reads and writes, and the paths of the site's pages and files under the built root (dist/), which
// holds every page and every file they load (scripts/build/distribution/distribution.mjs copies them): the site's address, a page an area,
// a page a card. A page addresses any of them relative to itself, through the family's one maker of
// addresses.

import { PRODUCT } from "../consts/product.mjs";
import {
	FAMILY_FONTS_PATH,
	FAMILY_PRESS_SOUND_PATH,
	FAMILY_OUTPUT_FOLDER,
} from "../../shared/build/places.mjs";
import { AWS_ICON_DIRECTORY } from "../../shared/consts/icon-paths.mjs";
import { join, resolve } from "node:path";
import { PAGE_CONFIG } from "./config.mjs";
import { buildAddress, buildDomId } from "../../shared/addresses/addresses.mjs";

const sourceRoot = resolve(import.meta.dirname, "../../..");

const siteSourceFolder = resolve(import.meta.dirname, "..");

const outputFolder = join(sourceRoot, "dist");

const siteFolder = PRODUCT;

const pageFile = "index.html";

const homePage = `${siteFolder}/${pageFile}`;

const sunsetPage = `cloudsunset/${pageFile}`;

const stylesheetPath = PAGE_CONFIG.styles.out;

const scriptPath = PAGE_CONFIG.scripts.out;

const logoPath = "shared/logos/cloud-soup.svg";

const AWS_ICONS = `${FAMILY_OUTPUT_FOLDER}/${AWS_ICON_DIRECTORY}`;

const ANCHOR_MARK = "#";

const buildAreaPagePath = (area) => `${siteFolder}/${area}/${pageFile}`;

const buildCardPagePath = (area, service) =>
	`${siteFolder}/${area}/${service}/${pageFile}`;

const buildAwsIconPath = (file) => `${AWS_ICONS}/${file}`;

// Use a bare fragment on the current page so navigation preserves its document and focus.
const buildRelativeAddress = (pagePath, path, anchor = null) => {
	if (path === pagePath && anchor !== null)
		return ANCHOR_MARK + buildDomId(anchor);
	return buildAddress({ page: path, from: pagePath, anchor });
};

export {
	sourceRoot as SOURCE_ROOT,
	siteSourceFolder,
	siteFolder,
	outputFolder as OUTPUT_FOLDER,
	FAMILY_FONTS_PATH as FONTS_STYLESHEET_PATH,
	homePage,
	logoPath,
	FAMILY_PRESS_SOUND_PATH as PRESS_SOUND_PATH,
	scriptPath,
	stylesheetPath,
	sunsetPage,
	buildRelativeAddress,
	buildAreaPagePath,
	buildAwsIconPath,
	buildCardPagePath,
};
