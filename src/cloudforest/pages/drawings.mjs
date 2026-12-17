// The pages' drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (src/shared/build/build-drawing-renderer.mjs). use() is the drawing of the sprite's symbol used by reference (use.svg): the symbol's
// id and the place's attributes.
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { join } from "node:path";
import { buildDrawingRenderer } from "../../shared/build/build-drawing-renderer.mjs";
import { SOURCE_ROOT, APP } from "./paths.mjs";

const DIR = join(APP, "assets", "drawings");
const HIDDEN = ' aria-hidden="true"';
const UNFOCUSED = ' focusable="false"';
const END_DRAWINGS = [
	"place-animal.svg",
	"place-fireflies.svg",
	"place-head.svg",
	"place-star.svg",
	"place-stump.svg",
	"place-use.svg",
];

const { drawing, file } = buildDrawingRenderer(DIR, SOURCE_ROOT);

// A decorative sprite must stay outside the keyboard focus order.
function use(symbolReference, className, more = "") {
	const tail = more === "focusable" ? UNFOCUSED : more;
	return drawing("use", {
		ref: symbolReference,
		attrs: (className ? ` class="${className}"` : "") + HIDDEN + tail,
	});
}

// the drawings the script completes, as their files stand, their places left for it: the end's figures (place-*.svg)
function readScriptDrawings() {
	return Object.fromEntries(
		END_DRAWINGS.map((filename) => filename.replace(/\.svg$/, "")).map(
			(name) => [name, file(name)],
		),
	);
}

export { drawing, use, readScriptDrawings };

export function renderServiceLetterTile(iconLetter) {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><text x="32" y="47" text-anchor="middle" font-size="42" fill="#263328">${formatHtmlText(iconLetter)}</text></svg>\n`;
}
