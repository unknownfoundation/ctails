// Page renderers receive the family's navigation templates from the build command.
import {
	AWS_ICON_FOLDER,
	FAMILY_ASSET_PATHS,
} from "../../shared/config/asset-paths.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { FAMILY_ENTRIES } from "../../../src/sites.mjs";

export const PAGE_ASSETS = Object.freeze({
	awsIcons: AWS_ICON_FOLDER,
	logos: REPOSITORY_LAYOUT.familyFolder + "/" + FAMILY_ASSET_PATHS.logos.source,
	bar: FAMILY_ENTRIES.siteBar,
	foot: FAMILY_ENTRIES.siteFoot,
});
