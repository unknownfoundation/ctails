// Discovery reads the same source shelves in stand-alone commands and checks.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";
import { REPOSITORY_SCRATCH } from "./repository-scratch.mjs";

export const PRODUCT_DISCOVERY = Object.freeze({
	layout: REPOSITORY_LAYOUT,
	scratch: REPOSITORY_SCRATCH,
	nonProductFolders: ["apps", "shared", "family"],
});
