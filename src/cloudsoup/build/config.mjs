// What sets the page: config/site.json (the area it draws, its panels, the order of the sections of a card's Rules and
// Cost, the names allowed to hold a figure in a word).
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, SITE_SOURCE_FOLDER } from "./paths.mjs";

const CONFIG = JSON.parse(
	openSourceFiles(SOURCE_ROOT).read(
		join(SITE_SOURCE_FOLDER, "config", "site.json"),
		"utf8",
	),
);

export { CONFIG };
