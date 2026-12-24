// The pages' drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (src/shared/build/build-drawing-renderer.mjs). use() is the drawing of the sprite's symbol used by reference (use.svg): the symbol's
// id and the place's attributes.

import { join } from "node:path";
import { buildDrawingRenderer } from "../../../shared/build/build-drawing-renderer.mjs";
import { readFamilySourcePath } from "../../../shared/build/places.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { REPOSITORY_ROOT, siteSourceFolder } from "../paths.mjs";

const svgSuffixPattern = /\.svg$/;

const DRAWINGS_FOLDER = join(siteSourceFolder, "assets", "drawings");

const HIDDEN = ' aria-hidden="true"';

const UNFOCUSED = ' focusable="false"';

const endDrawings = [
	"place-animal.svg",
	"place-fireflies.svg",
	"place-head.svg",
	"place-star.svg",
	"place-stump.svg",
	"place-use.svg",
];

const { renderDrawing, file } = buildDrawingRenderer(
	DRAWINGS_FOLDER,
	REPOSITORY_ROOT,
);

// Sprite references are decorative; the caller can also suppress SVG focus.
const renderDrawingUse = (symbolReference, className, extraAttributes = "") => {
	const focusAttributes =
		extraAttributes === "focusable" ? UNFOCUSED : extraAttributes;
	return renderDrawing("use", {
		ref: symbolReference,
		attrs:
			(className ? ` class="${className}"` : "") + HIDDEN + focusAttributes,
	});
};

// the drawings the script completes, as their files stand, their places left for it: the end's figures (place-*.svg)
const readScriptDrawings = () => {
	return Object.fromEntries(
		endDrawings
			.map((filename) => filename.replace(svgSuffixPattern, ""))
			.map((name) => [name, file(name)]),
	);
};

export const readAnimalFigures = () =>
	buildSourceFileReader().read(
		join(readFamilySourcePath(), "assets", "animals", "figures.svg"),
		"utf8",
	);

export { renderDrawing, readScriptDrawings, renderDrawingUse };

export const renderServiceLetterTile = (iconLetter) => {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><text x="32" y="47" text-anchor="middle" font-size="42" fill="#263328">${formatHtmlText(iconLetter)}</text></svg>\n`;
};
