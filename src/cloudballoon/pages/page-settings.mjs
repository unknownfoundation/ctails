// What sets the page: config/site.json (the quiz the page draws, the names allowed to hold a figure in a word) and the
// sound's settings, config/sounds.json (the volume, the limiter, each sound's kind, pitches and level). The quiz's
// rules, config/rules/quiz.json, are read by rules.mjs alone.
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, SITE_SOURCE_FOLDER } from "./paths.mjs";

const readProductConfiguration = (...path) =>
	JSON.parse(
		openSourceFiles(SOURCE_ROOT).read(
			join(SITE_SOURCE_FOLDER, "config", ...path),
			"utf8",
		),
	);
const SITE_CONFIG = readProductConfiguration("site.json");
const SOUND_CONFIG = readProductConfiguration("sounds.json");
const REVIEW_CONFIG = readProductConfiguration("review.json");

export { SITE_CONFIG, REVIEW_CONFIG, SOUND_CONFIG };
