import { listMarkupNodes } from "../../../src/shared/build/html.mjs";

export const elementDescendants = (node) =>
	[...listMarkupNodes(node)].filter((child) => child.type === "element");
