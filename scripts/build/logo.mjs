// A family logo for a masthead whose logo moves: the drawing inside the shared file
// (the family’s assets/logos/<name>.svg) as it stands, its comments, title and style dropped, its ids prefixed so
// they never meet the page's own, its white space between elements dropped. The site's drawing frames it and marks
// the part that moves. A logo that stands still is the shared file itself, in an <img>.
import { openSourceFiles } from "../repository/source-files.mjs";
import { join } from "node:path";
import { CROSS_PRODUCT_ROOT } from "./places.mjs";

const LOGOS = join(CROSS_PRODUCT_ROOT, "assets", "logos");
const PREFIX = "mh-";

function logoBody(name) {
	const text = openSourceFiles()
		.read(join(LOGOS, name + ".svg"), "utf8")
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<title[\s\S]*?<\/title>/g, "")
		.replace(/<style[\s\S]*?<\/style>/g, "");
	return text
		.slice(
			text.indexOf(">", text.indexOf("<svg")) + 1,
			text.lastIndexOf("</svg>"),
		)
		.replace(/\sid="([\w-]+)"/g, ` id="${PREFIX}$1"`)
		.replace(/href="#([\w-]+)"/g, `href="#${PREFIX}$1"`)
		.replace(/url\(#([\w-]+)\)/g, `url(#${PREFIX}$1)`)
		.trim()
		.replace(/>\s+</g, "><");
}

// a logo's body cut in two at the first element that starts with `mark`: what stands, and the part that moves
function logoParts(name, mark) {
	const body = logoBody(name);
	const at = body.indexOf(mark);
	return at < 0 ? null : [body.slice(0, at), body.slice(at)];
}

export { logoBody, logoParts };
