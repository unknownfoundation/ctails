// Each family asset's delivered prefix names the source folder that owns it.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";
import {
	ICON_ASSET_DIRECTORY,
	ICON_DIRECTORY,
	AWS_ICON_SUBDIRECTORY,
} from "../../../src/shared/consts/icon-paths.mjs";
import { FAMILY_OUTPUT_FOLDER } from "../../../src/shared/build/places.mjs";

const FAMILY_ASSET_FOLDER = REPOSITORY_LAYOUT.assetFolder;

export const FAMILY_ASSET_PATHS = Object.freeze({
	portraits: Object.freeze({
		source: `${FAMILY_ASSET_FOLDER}/animals/portraits/`,
		delivered: "shared/animals/",
	}),
	logos: Object.freeze({
		source: `${FAMILY_ASSET_FOLDER}/logos/`,
		delivered: "shared/logos/",
	}),
	icons: Object.freeze({
		source: `${ICON_ASSET_DIRECTORY}/`,
		delivered: `${FAMILY_OUTPUT_FOLDER}/${ICON_DIRECTORY}/`,
	}),
	fonts: Object.freeze({
		source: `${FAMILY_ASSET_FOLDER}/fonts/`,
		delivered: "shared/fonts/",
	}),
});

export const AWS_ICON_FOLDER =
	REPOSITORY_LAYOUT.familyFolder +
	"/" +
	FAMILY_ASSET_PATHS.icons.source +
	AWS_ICON_SUBDIRECTORY;
