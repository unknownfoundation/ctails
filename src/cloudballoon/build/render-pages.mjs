import { writeLeftOutReport } from "../../shared/build/select-held-records.mjs";
// Builds the static reading and one independently loadable, checked part per public area.
import { renderPageWithContentPolicy } from "../../shared/build/content-policy.mjs";
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { formatAreaPart } from "./content/area-parts.mjs";
import { resolveParts } from "../../shared/build/resolve-parts.mjs";
import { ROOT as SOURCE_ROOT } from "../../shared/build/source-files.mjs";
import { ownWords, used } from "./content/locales.mjs";
import {
	writeBuildProblem,
	readBuildProblemCount,
} from "../../shared/build/problems.mjs";
import { OUTPUT_FOLDER, siteSourceFolder } from "./paths.mjs";
import { siteConfig, soundConfig } from "./content/page-settings.mjs";
import { areaPartIds, questionPool } from "./content/read-catalogue.mjs";
import { renderQuizPage } from "./templates/page.mjs";
import {
	listPageLabels,
	checkFiguresInWords,
	checkShownWords,
} from "../../shared/build/page-checks.mjs";
import {
	renderPageWithRobotsMetadata,
	readRobotsAgents,
} from "../../shared/build/robots.mjs";

requireWebSearchRules();

const robotsAgents = readRobotsAgents();

// System reads these words for its component examples.
const systemWords = ["link.card", "question.pickTwo"];
const areaNoticeWords = ["home.noQuestions", "home.listNext", "home.listLast"];

checkFiguresInWords(ownWords(), siteConfig.namesWithFigures, writeBuildProblem);
// Keep the source templates indented. A newline already separates these tags in the shipped page.
export function* renderPages({
	settings: manifest,
	argumentsList: _argumentsList,
	readStamp,
	pageAssets,
}) {
	const buildStamp = readStamp();
	const html = renderPageWithRobotsMetadata(
		renderPageWithContentPolicy(
			renderQuizPage(buildStamp, pageAssets).replace(/>\n[ \t]+</g, ">\n<"),
		),
		robotsAgents,
	);
	listPageLabels(html, { used, warn: writeBuildProblem });
	checkShownWords(ownWords(), used, {
		warn: writeBuildProblem,
		apart: [...areaNoticeWords, ...systemWords],
	});
	const sound = yield {
		kind: "sound",
		scripts: manifest.scripts,
		settings: soundConfig,
		root: SOURCE_ROOT,
		options: {
			title: "Cloud Balloon's sound",
			settingsFile: join(siteSourceFolder, "config/sounds.mjs"),
			api: "balloonSound",
		},
	};

	// The stages that follow read the report, and so does the declaration of the parts below.
	writeLeftOutReport("cloudballoon");
	const declared = resolveParts(
		SOURCE_ROOT,
		manifest.parts,
		manifest.distributionFolder,
	);
	if (
		areaPartIds.slice().sort().join() !==
		declared.files
			.map((file) => file.name)
			.sort()
			.join()
	)
		writeBuildProblem(
			"Declared build parts differ from generated quiz area IDs",
		);
	if (readBuildProblemCount() === 0) {
		const folder = join(OUTPUT_FOLDER, "parts");
		mkdirSync(folder, { recursive: true });
		for (const id of areaPartIds) {
			const { questions } = questionPool.parts[id];
			const script = formatAreaPart(id, questions);
			writeFileSync(join(folder, `${id}.js`), script);
			process.stdout.write(
				id +
					": " +
					questions.length +
					" questions, " +
					Buffer.byteLength(script) +
					" bytes\n",
			);
		}
		writeFileSync(join(OUTPUT_FOLDER, "index.html"), html);
		writeFileSync(join(OUTPUT_FOLDER, manifest.dist.sound), sound);
	}
	const publicAreas = questionPool.areas.filter((area) =>
		questionPool.rows.includes(area.id),
	);
	process.stdout.write(
		"cloudballoon: " +
			publicAreas.length +
			" areas, " +
			publicAreas.reduce((sum, area) => sum + area.ids.length, 0) +
			" questions, " +
			Buffer.byteLength(html) +
			" HTML bytes, " +
			readBuildProblemCount() +
			" problems\n",
	);
	return Number(readBuildProblemCount() > 0);
}
