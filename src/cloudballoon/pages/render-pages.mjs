// Builds the static reading and one independently loadable, checked part per public area.
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { encodeAreaPart } from "./area-parts.mjs";
import { resolveParts } from "../../shared/build/resolve-parts.mjs";
import { ROOT as SOURCE_ROOT } from "../../shared/build/source-files.mjs";
import { ownWords, used } from "./locales.mjs";
import {
	writeBuildProblem,
	readBuildProblemCount,
} from "../../shared/build/problems.mjs";
import { OUTPUT_FOLDER, SITE_SOURCE_FOLDER } from "./paths.mjs";
import { SITE_CONFIG, SOUND_CONFIG } from "./page-settings.mjs";
import { AREA_PART_IDS, QUESTION_POOL } from "./read-catalogue.mjs";
import { page } from "./page.mjs";
import {
	checkPage,
	checkFiguresInWords,
	checkShownWords,
} from "../../shared/build/page-checks.mjs";
import {
	writeRobotsMeta,
	readRobotsAgents,
} from "../../shared/build/robots.mjs";

requireWebSearchRules();

const ROBOTS_AGENTS = readRobotsAgents();

// System reads these words for its component examples.
const SYSTEM_WORDS = ["link.card", "question.pickTwo"];
const AREA_NOTICE_WORDS = [
	"home.noQuestions",
	"home.listNext",
	"home.listLast",
];

checkFiguresInWords(
	ownWords(),
	SITE_CONFIG.namesWithFigures,
	writeBuildProblem,
);
// Keep the source templates indented. A newline already separates these tags in the shipped page.
export function* renderPages(manifest, _args, readStamp, pageAssets) {
	const buildStamp = readStamp();
	const html = writeRobotsMeta(
		page(buildStamp, pageAssets).replace(/>\n[ \t]+</g, ">\n<"),
		ROBOTS_AGENTS,
	);
	checkPage(html, { used, warn: writeBuildProblem });
	checkShownWords(ownWords(), used, {
		warn: writeBuildProblem,
		apart: [...AREA_NOTICE_WORDS, ...SYSTEM_WORDS],
	});
	const sound = yield {
		kind: "sound",
		scripts: manifest.scripts,
		settings: SOUND_CONFIG,
		root: SOURCE_ROOT,
		options: {
			title: "Cloud Balloon's sound",
			settingsFile: join(SITE_SOURCE_FOLDER, "config/sounds.mjs"),
			api: "balloonSound",
		},
	};

	const declared = resolveParts(
		SOURCE_ROOT,
		manifest.parts,
		manifest.distributionFolder,
	);
	if (
		AREA_PART_IDS.slice().sort().join() !==
		declared.files
			.map((file) => file.name)
			.sort()
			.join()
	)
		writeBuildProblem(
			"Declared build parts differ from generated quiz area IDs",
		);
	if (!readBuildProblemCount()) {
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
		writeFileSync(join(OUTPUT_FOLDER, manifest.dist.sound), sound);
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
			readBuildProblemCount() +
			" problems",
	);
	return readBuildProblemCount() ? 1 : 0;
}
