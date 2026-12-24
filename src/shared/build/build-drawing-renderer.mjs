// The template supplies drawing structure and the caller supplies the values for its marked slots.
import { buildSourceFileReader } from "./source-files.mjs";
import { join } from "node:path";
import { writeBuildProblem } from "./problems.mjs";

const trailingLineBreak = /\n$/;
const slot = /\{\{(\w+)\}\}/g;
const SVG = ".svg";

const buildDrawingRenderer = (folder, root) => {
	const cachedDrawings = new Map();
	const readDrawingFile = (name) => {
		if (!cachedDrawings.has(name))
			cachedDrawings.set(
				name,
				buildSourceFileReader(root)
					.read(join(folder, name + SVG), "utf8")
					.replace(trailingLineBreak, ""),
			);

		return cachedDrawings.get(name);
	};
	const renderDrawing = (name, slots = {}) =>
		readDrawingFile(name).replace(slot, (match, slotName) => {
			if (slotName in slots) return String(slots[slotName]);
			writeBuildProblem(`the drawing ${name} has no value for {{${slotName}}}`);

			return match;
		});

	return { drawing: renderDrawing, file: readDrawingFile };
};

export { buildDrawingRenderer };
