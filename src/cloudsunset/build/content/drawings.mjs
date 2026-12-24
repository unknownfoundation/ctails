// The page's drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (src/shared/build/build-drawing-renderer.mjs).
import { buildDrawingRenderer } from "../../../shared/build/build-drawing-renderer.mjs";
import { SOURCE_ROOT, drawingsFolder } from "../paths.mjs";

const { renderDrawing: renderSiteDrawing } = buildDrawingRenderer(
	drawingsFolder,
	SOURCE_ROOT,
);

export { renderSiteDrawing as renderDrawing };

// the logo's geometry, in its own 64 units: the top of the sun's cut as the shared file draws it, and how much higher
// the window it becomes reaches, so the sun can start up there and sink behind a cut that stands still
const CUT_LEFT = 34,
	CUT_TOP = 30,
	CUT_WIDTH = 22,
	CUT_HEIGHT = 14.2;

const CUT_REACH = 14;

// a length of the drawing is written to this many significant digits
const LENGTH_DIGITS = 6;

const sunPattern =
	/<circle([^>]*?)\sclip-path="(url\(#masthead-[\w-]+\))"\s*\/>/;

const formatLength = (length) =>
	String(Number(length.toPrecision(LENGTH_DIGITS)));

const renderRectangle = ({ left, top, width, height }) =>
	`<rect x="${formatLength(left)}" y="${formatLength(top)}" width="${formatLength(width)}" height="${formatLength(height)}"/>`;

// The sun's cut becomes a window that stands still while the sun moves behind it. At rest the picture is the file's.
export const buildMastheadLogo = ({
	readLogo,
	renderDrawing,
	writeBuildProblem,
}) => {
	let body = readLogo();
	const sun = sunPattern.exec(body);
	const top = renderRectangle({
		left: CUT_LEFT,
		top: CUT_TOP,
		width: CUT_WIDTH,
		height: CUT_HEIGHT,
	});
	if (!(sun && body.includes(top))) {
		writeBuildProblem(
			"the shared cloud-sunset.svg: the sun or the top of its cut is not where the build looks for it",
		);
		return "";
	}
	body = body.split(top).join(
		renderRectangle({
			left: CUT_LEFT,
			top: CUT_TOP - CUT_REACH,
			width: CUT_WIDTH,
			height: CUT_HEIGHT + CUT_REACH,
		}),
	);
	body = body
		.split(sun[0])
		.join(
			`<g clip-path="${sun[2]}"><circle class="masthead-sun"${sun[1]}/></g>`,
		);
	return renderDrawing("masthead-logo", { logo: body });
};
