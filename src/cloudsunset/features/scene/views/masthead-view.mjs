// The masthead, large at the page's head and its h1: the logo, drawn into the page from the shared file
// (src/shared/build/logo.mjs) so that its sun can move, and the name, "Cloud" light and the site's word heavy.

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
function renderMastheadLogo({ readLogo, drawing, writeBuildProblem }) {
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
	return drawing("masthead-logo", { logo: body });
}

function renderMasthead(markup) {
	const { renderWord } = markup;
	// the space after "Cloud" stays inside its span, so the two words keep their gap however the spans are styled
	const name =
		`<span class="masthead-name"><span data-label="masthead.cloud" class="masthead-cloud">${renderWord("masthead.cloud")} </span>` +
		`<span data-label="bar.products.cloudsunset" class="masthead-wordmark">${renderWord("bar.products.cloudsunset")}</span></span>`;
	return `<div class="masthead-block masthead-large"><h1 class="masthead-content">${renderMastheadLogo(markup)}${name}</h1></div>`;
}

export { renderMasthead };
