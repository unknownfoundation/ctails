import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";

export const readSceneList = (site, kind, { required = false } = {}) => {
	const file = join(ROOT, "tests/browser", site, kind, "scenes.json");
	return required || existsSync(file)
		? JSON.parse(readFileSync(file, "utf8"))
		: [];
};
