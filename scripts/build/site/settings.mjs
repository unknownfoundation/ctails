// Licence addresses keep their notice alongside the files they cover.
import { FAMILY_FONTS_PATH } from "../../../src/shared/build/places.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { PRODUCT_FEATURES } from "../../shared/config/product-features.mjs";

const CODE_LICENCE = "shared/LICENSE";

const CONTENT_LICENCE = "shared/LICENSE-CONTENT";

export const DELIVERY = Object.freeze({
	folder: REPOSITORY_LAYOUT.distributionFolder,
	inventoryFile: REPOSITORY_LAYOUT.buildInventoryFile,
	buildPrefix: "build-",
	previousFolder: "previous",
	features: PRODUCT_FEATURES,
	robots: "robots.txt",
	lockSuffix: ".assembly-lock",
	metadataFiles: 2,
	landing: Object.freeze({
		file: "index.html",
		home: "cloudsoup/index.html",
		product: "cloudsoup",
		generator: "scripts/build/site/site.mjs",
		words: Object.freeze(["masthead.cloud", "bar.products.cloudsoup"]),
		styles: Object.freeze([FAMILY_FONTS_PATH, "cloudsoup/cloudsoup.css"]),
	}),
	codeLicence: CODE_LICENCE,
	contentLicence: CONTENT_LICENCE,
	fontLicence: "shared/fonts/ofl.txt",
	licenceSources: Object.freeze({
		[CONTENT_LICENCE]: "LICENSE-CONTENT",
		[CODE_LICENCE]: "LICENSE",
	}),
});
