// Select the family’s animal drawings and shared parts used by the ending.
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { join } from "node:path";
import { ANIMALS } from "./content.mjs";
import { CROSS_PRODUCT_ROOT } from "./paths.mjs";

const SOURCE = join(CROSS_PRODUCT_ROOT, "assets", "animals", "figures.svg");
const OPEN = "<defs>";
const CLOSE = "</defs>";
const CROSS_PRODUCT_PARTS = new Set([
	"w-in",
	"w-bite",
	"w-trunk",
	"w-arms",
	"w-arms-up",
	"w-star",
]);
const FIGURE_PART = /^ {4}<\w+ id="([^"]+)"/;

export function readEndingFigures() {
	const svg = buildSourceFileReader()
		.read(SOURCE, "utf8")
		.replace(/<!--[\s\S]*?-->/g, "");
	const lines = svg
		.slice(svg.indexOf(OPEN) + OPEN.length, svg.indexOf(CLOSE))
		.split("\n");
	let isIncluded = false;
	return lines
		.filter((line) => {
			const part = FIGURE_PART.exec(line)?.[1];
			if (part)
				isIncluded =
					CROSS_PRODUCT_PARTS.has(part) ||
					ANIMALS.some((animal) => part.startsWith("w-" + animal + "-"));
			return isIncluded && line.trim();
		})
		.join("\n");
}
