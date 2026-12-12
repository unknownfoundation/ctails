// Builds the static reading and one independently loadable, checked part per public area.
import { requireWebSearchRules } from "../../../scripts/build/web-search-words.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { encodeAreaPart } from "./area-parts.mjs";
import { resolveParts } from "../../../scripts/build/parts.mjs";
import { ROOT as SOURCE_ROOT } from "../../../scripts/build/places.mjs";
import { ownWords, used } from "./locales.mjs";
import { warn, problems } from "../../../scripts/build/problems.mjs";
import { OUTPUT_FOLDER, SITE_SOURCE_FOLDER } from "./paths.mjs";
import { SITE_CONFIG, SOUND_CONFIG } from "./page-settings.mjs";
import { AREA_PART_IDS, QUESTION_POOL } from "./read-catalogue.mjs";
import { page } from "../views/page.mjs";
import {
	checkPage,
	figuresInWords,
	wordsShown,
} from "../../../scripts/build/page-checks.mjs";
import { soundScript, soundsPlayed } from "../../../scripts/build/sound.mjs";
import { buildStamp } from "../../../scripts/build/build-stamp.mjs";
import {
	addRobotsMeta,
	readRobotsAgents,
} from "../../../scripts/build/robots.mjs";

requireWebSearchRules();

const ROBOTS_AGENTS = readRobotsAgents();

// System reads these words for its component examples.
const SYSTEM_WORDS = ["link.card", "question.pickTwo"];
const AREA_NOTICE_WORDS = [
	"home.noQuestions",
	"home.listNext",
	"home.listLast",
];

figuresInWords(ownWords(), SITE_CONFIG.namesWithFigures, warn);
// Keep the source templates indented. A newline already separates these tags in the shipped page.
export function renderPages(manifest) {
	const html = addRobotsMeta(
		page(buildStamp).replace(/>\n[ \t]+</g, ">\n<"),
		ROBOTS_AGENTS,
	);
	checkPage(html, { used, warn });
	wordsShown(ownWords(), used, warn, [...AREA_NOTICE_WORDS, ...SYSTEM_WORDS]);
	// the sound, one file that plays alone (the design system's sheet of sounds loads it as it is): the family's sound with
	// this site's settings; every sound the page's script plays is one the settings hold
	soundsPlayed(manifest.scripts, SOUND_CONFIG, warn, SOURCE_ROOT);
	const sound = soundScript({
		title: "Cloud Balloon's sound",
		settingsFile: join(SITE_SOURCE_FOLDER, "config/sounds.json"),
		api: "balloonSound",
	});

	const declared = resolveParts(SOURCE_ROOT, "cloudballoon", manifest.parts);
	if (
		AREA_PART_IDS.slice().sort().join() !==
		declared.files
			.map((file) => file.name)
			.sort()
			.join()
	)
		warn("Declared build parts differ from generated quiz area IDs");
	if (!problems) {
		const folder = join(OUTPUT_FOLDER, "parts");
		mkdirSync(folder, { recursive: true });
		for (const id of AREA_PART_IDS) {
			const { questions } = QUESTION_POOL.parts[id];
			const script = encodeAreaPart(id, questions);
			writeFileSync(join(folder, id + ".js"), script);
			console.log(
				id +
					": " +
					questions.length +
					" questions, " +
					Buffer.byteLength(script) +
					" bytes",
			);
		}
		writeFileSync(join(OUTPUT_FOLDER, "index.html"), html);
		writeFileSync(join(OUTPUT_FOLDER, "sound.js"), sound);
	}
	const publicAreas = QUESTION_POOL.areas.filter((area) =>
		QUESTION_POOL.rows.includes(area.id),
	);
	console.log(
		"cloudballoon: " +
			publicAreas.length +
			" areas, " +
			publicAreas.reduce((sum, area) => sum + area.ids.length, 0) +
			" questions, " +
			Buffer.byteLength(html) +
			" HTML bytes, " +
			problems +
			" problems",
	);
	return problems ? 1 : 0;
}

if (import.meta.main) {
	const { readSiteBuild } = await import("../../../scripts/build/places.mjs");
	process.exitCode = await renderPages(
		readSiteBuild("cloudballoon"),
		process.argv.slice(2),
	);
}
