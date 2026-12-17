// Pseudo text can be longer than the product text it replaces.
import { REPOSITORY_SCRATCH } from "../../shared/config/repository-scratch.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";

export const PSEUDO_BUILD = Object.freeze({
	copiedFiles: Object.freeze([
		"scripts",
		"package.json",
		"LICENSE",
		"LICENSE-CONTENT",
	]),
	scratch: REPOSITORY_SCRATCH,
	scratchPrefix: "pseudo-locale-",
	localeFolder: REPOSITORY_LAYOUT.localeFolder,
	pageSettings: REPOSITORY_LAYOUT.pageSettings,
	familyAbout:
		REPOSITORY_LAYOUT.familyFolder +
		"/" +
		REPOSITORY_LAYOUT.localeFolder +
		"/about.mjs",
	command: "scripts/build/product/product.mjs",
	output: "dist",
	budgets: Object.freeze({
		default: Number.MAX_SAFE_INTEGER,
		sites: Object.freeze({}),
	}),
});
