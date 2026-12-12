// The pages' drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (scripts/build/drawings.mjs). use() is the drawing of the sprite's symbol used by reference (use.svg): the symbol's
// id and the place's attributes.
import { E } from "../../shared/lib/escape.mjs";
import { join } from "node:path";
import { drawingsIn } from "../../../scripts/build/drawings.mjs";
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

const { drawing, file } = drawingsIn(DIR, SOURCE_ROOT);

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
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><text x="32" y="47" text-anchor="middle" font-size="42" fill="#263328">${E(iconLetter)}</text></svg>\n`;
}
