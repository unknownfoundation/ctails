import { AWS_ICON_ASSET_DIRECTORY } from "../../../src/shared/consts/icon-paths.mjs";
import { FAMILY_FOLDER } from "../../../src/sites.mjs";

// The icon inventory uses AWS's source asset identities.
export const ICON_PACKAGE = `${FAMILY_FOLDER}/${AWS_ICON_ASSET_DIRECTORY}/`;

export const FOREST_WORD_NAMESPACE =
	/^src\/cloudforest\/locales\/(?:game|game-description|rules)\.(?:json|mjs)$/;

export const FOREST_LAYOUT =
	/^src\/cloudforest\/config\/table-layout\/[^/]+\.(?:json|mjs)$/;

export const NAME_GRAMMAR_SITES = Object.freeze([
	"shared",
	"cloudballoon",
	"cloudsoup",
	"cloudsunset",
	"cloudforest",
]);

export const NAME_ROLE_SITES = Object.freeze([]);
