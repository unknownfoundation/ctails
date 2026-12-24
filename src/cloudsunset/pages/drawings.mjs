// The page's drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (src/shared/build/build-drawing-renderer.mjs).
import { buildDrawingRenderer } from "../../shared/build/build-drawing-renderer.mjs";
import { SOURCE_ROOT, DRAWINGS_FOLDER } from "./paths.mjs";

const { drawing } = buildDrawingRenderer(DRAWINGS_FOLDER, SOURCE_ROOT);

export { drawing };
