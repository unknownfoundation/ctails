import { readFileSync } from "node:fs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";

const app = new URL("../../../src/cloudsunset/", import.meta.url);

export const readSunsetFile = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, app)), "utf8");
