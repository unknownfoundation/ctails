// The page's drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (scripts/build/drawings.mjs).
import { join } from "node:path";
import { drawingsIn } from "../../../scripts/build/drawings.mjs";
import { SOURCE_ROOT, SITE_SOURCE_FOLDER } from "./paths.mjs";

const { drawing } = drawingsIn(
	join(SITE_SOURCE_FOLDER, "assets", "drawings"),
	SOURCE_ROOT,
);

export { drawing };
