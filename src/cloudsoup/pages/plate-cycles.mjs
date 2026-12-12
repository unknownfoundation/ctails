// All pages in one build share the same area and group colour assignments.
import { areas } from "./read-reference.mjs";
import { allocatePlateCycles } from "../managers/scene/allocate-plate-cycles.mjs";

export const { resolveAreaCycle, groupCycleById } = allocatePlateCycles(areas);
