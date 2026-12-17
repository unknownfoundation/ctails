/** @param {import("acorn").Node & {generator?: boolean}} callable */
export const findFunctionException = (callable) =>
	callable.generator ? "generator" : undefined;
