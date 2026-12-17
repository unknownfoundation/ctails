// The lint check measures the same configuration the formatter uses.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";

export const CONFIG = "biome.jsonc";

export const BASELINE = "tool-baselines.json";
export const BUNDLE_SETTINGS_FILE = "scripts/shared/config/bundles.mjs";
export const ROOT_FILES = Object.freeze([
	".jscpd.json",
	CONFIG,
	"cspell.json",
	REPOSITORY_LAYOUT.packageManifest,
	BASELINE,
]);

export const TOOL_ENTRY = "../../../node_modules/@biomejs/biome/bin/biome";
export const DIRECTORIES = Object.freeze(["src", "scripts", "tests"]);
export const FILE_KIND = /\.(?:m?js|css|json)$/;
export const FRAME_SAMPLE = /^tests\/browser\/cloudsoup\/frames\/sample\.json$/;
