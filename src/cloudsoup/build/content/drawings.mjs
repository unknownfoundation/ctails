// The page's drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (src/shared/build/build-drawing-renderer.mjs).
import { join } from "node:path";
import { buildDrawingRenderer } from "../../../shared/build/build-drawing-renderer.mjs";
import { SOURCE_ROOT, siteSourceFolder } from "../paths.mjs";

let renderDrawing;

export const readPageDrawings = () => {
	if (renderDrawing) return;
	({ renderDrawing } = buildDrawingRenderer(
		join(siteSourceFolder, "assets", "drawings"),
		SOURCE_ROOT,
	));
};

export { renderDrawing };
