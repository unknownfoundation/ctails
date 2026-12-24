import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { compactStylesheet } from "../../../scripts/shared/testing/compact-stylesheet.mjs";
import { readFileSync } from "node:fs";

const app = new URL("../../../src/cloudforest/", import.meta.url);

export const read = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, app)), "utf8");

export const readTableProofSource = (path) => {
	const source = read(path);
	return path.endsWith(".css") ? compactStylesheet(source) : source;
};
