import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { readFileSync } from "node:fs";

const app = new URL("../../../src/cloudforest/", import.meta.url);
export const read = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, app)), "utf8");
