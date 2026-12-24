// The page's drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (src/shared/build/build-drawing-renderer.mjs).
import { buildLogoParts } from "../../../shared/build/logo.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import { join } from "node:path";
import { buildDrawingRenderer } from "../../../shared/build/build-drawing-renderer.mjs";
import { SOURCE_ROOT, siteSourceFolder } from "../paths.mjs";

const { renderDrawing } = buildDrawingRenderer(
	join(siteSourceFolder, "assets", "drawings"),
	SOURCE_ROOT,
);

export { renderDrawing };

// The large logo animates only the group that holds its aerostat.
const AEROSTAT_GROUP = '<g transform="translate(44 3)';

export const readMastheadLogo = (logosFolder) => {
	const parts = buildLogoParts("cloud-balloon", AEROSTAT_GROUP, logosFolder);
	if (!parts) {
		writeBuildProblem(
			"the logo cloud-balloon.svg has no aerostat group where the build looks for it",
		);
		return "";
	}
	return renderDrawing("masthead-logo", { logo: parts[0], aerostat: parts[1] });
};
