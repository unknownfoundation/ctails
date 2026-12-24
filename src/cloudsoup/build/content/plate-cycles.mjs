// All pages in one build share the same area and group colour assignments.
import { areas } from "./read-reference.mjs";
import { buildPlateCycles } from "./build-plate-cycles.mjs";

export let resolveAreaCycle, groupCycleById;

export const readPlateCycles = () => {
	({ resolveAreaCycle, groupCycleById } = buildPlateCycles(areas));
};
