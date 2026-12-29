// Builds the static reading and one independently loadable, checked part per public area.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { renderPageWithContentPolicy } from "../../shared/build/content-policy.mjs";
import { buildFootPresentation } from "../../shared/build/foot.mjs";
import {
	checkFiguresInWords,
	checkShownWords,
	listPageLabels,
} from "../../shared/build/page-checks.mjs";
import {
	readBuildProblemCount,
	writeBuildProblem,
} from "../../shared/build/problems.mjs";
import { readBarMarkup } from "../../shared/build/render-bar.mjs";
import { resolveParts } from "../../shared/build/resolve-parts.mjs";
import {
	readRobotsAgents,
	renderPageWithRobotsMetadata,
} from "../../shared/build/robots.mjs";
import { writeLeftOutReport } from "../../shared/build/left-out-report.mjs";
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import { HOME_ADDRESS } from "../consts/home-address.mjs";
import { PRODUCT_ID, SOUND_API } from "../consts/quiz-vocabulary.mjs";
import { formatAreaPart } from "./content/area-parts.mjs";
import { readMastheadLogo } from "./content/drawings.mjs";
import { ownWords, used } from "./content/locales.mjs";
import { siteConfig, soundConfig } from "./content/page-settings.mjs";
import { areaPartIds, questionPool } from "./content/read-catalogue.mjs";
import { OUTPUT_FOLDER, SOURCE_ROOT, siteSourceFolder } from "./paths.mjs";
import { renderQuizPage } from "./templates/page.mjs";

requireWebSearchRules();

const robotsAgents = readRobotsAgents();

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
			renderQuizPage(buildStamp, readMastheadLogo(pageAssets.logos), {
				environment: process.env,
				bar: readBarMarkup(PRODUCT_ID, pageAssets.bar),
				foot: buildFootPresentation({ templatePath: pageAssets.foot }),
			}).replace(/>\n[ \t]+</g, ">\n<"),
		),
		robotsAgents,
	);
	listPageLabels(html, { used, warn: writeBuildProblem });
	checkShownWords(ownWords(), used, {
		warn: writeBuildProblem,
		apart: areaNoticeWords,
	});
	const sound = yield {
		kind: "sound",
		scripts: manifest.scripts,
		settings: soundConfig,
		root: SOURCE_ROOT,
		options: {
			title: "Cloud Balloon's sound",
			settingsFile: join(siteSourceFolder, "config/sounds.mjs"),
			api: SOUND_API,
		},
	};

	// The stages that follow read the report, and so does the declaration of the parts below.
	writeLeftOutReport(PRODUCT_ID);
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
		const folder = resolve(
			SOURCE_ROOT,
			manifest.distributionFolder,
			manifest.parts.out,
		);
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
		writeFileSync(join(OUTPUT_FOLDER, HOME_ADDRESS), html);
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
