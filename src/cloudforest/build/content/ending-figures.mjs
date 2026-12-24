// Select the family’s animal drawings and shared parts used by the ending.
const OPEN = "<defs>";

const CLOSE = "</defs>";

const crossProductParts = new Set([
	"podium-in",
	"podium-bite",
	"podium-trunk",
	"podium-arms",
	"podium-arms-up",
	"podium-star",
]);

const figurePart = /^ {4}<\w+ id="([^"]+)"/;

export const readEndingFigures = (drawing, animals) => {
	const svg = drawing.replace(/<!--[\s\S]*?-->/g, "");
	const lines = svg
		.slice(svg.indexOf(OPEN) + OPEN.length, svg.indexOf(CLOSE))
		.split("\n");
	let isIncluded = false;
	return lines
		.filter((line) => {
			const part = figurePart.exec(line)?.[1];
			if (part)
				isIncluded =
					crossProductParts.has(part) ||
					animals.some((animal) => part.startsWith(`podium-${animal}-`));
			return isIncluded && line.trim();
		})
		.join("\n");
};
