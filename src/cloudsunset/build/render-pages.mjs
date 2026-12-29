// Cloud Sunset's build: writes dist/cloudsunset/index.html as static HTML from the site's data/, locales/ and
// config/, for the day the register was checked, or the day given (it reads no clock),
// checks it, and fails on any problem.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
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
import {
	readRobotsAgents,
	renderPageWithRobotsMetadata,
} from "../../shared/build/robots.mjs";
import { writeLeftOutReport } from "../../shared/build/left-out-report.mjs";
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import {
	PRODUCT_ID,
	UNDATED_VERSIONS_GROUP,
	VERSION_PERIOD_AHEAD,
} from "../consts/register-vocabulary.mjs";
import { aboutWords, readOwnWords, usedWordKeys } from "./content/locales.mjs";
import { siteConfig } from "./content/page-settings.mjs";
import {
	checkedDay,
	entries,
	renames,
	versions,
} from "./content/read-register.mjs";
import { buildRegisterModel } from "./content/register-model.mjs";
import { buildRegisterPagePresentation } from "./content/register-presentation.mjs";
import { OUTPUT_FOLDER } from "./paths.mjs";
import { renderPage } from "./templates/page.mjs";

requireWebSearchRules();

const robotsAgents = readRobotsAgents();

// what must not be left on the page: words of settings or credits, a way to a repository
const foundation = new URL(aboutWords.foot.makerAddress);

const leftBehind = [
	"Download this product",
	"Credits",
	`${foundation.host + foundation.pathname}/`,
	"GitHub Pages",
	"Open an issue",
	"Star on GitHub",
	"repository",
	"Settings",
	">Star<",
];

const CHECKED_ON = "--checked-on";

const isoDayPattern = /^\d{4}-\d{2}-\d{2}$/;

// the day of the check the page stands on: the day the register was checked, or another given as
// --checked-on=YYYY-MM-DD (or --checked-on YYYY-MM-DD)
const resolveRequestedDay = (argumentsList) => {
	const at = argumentsList.findIndex(
		(address) => address === CHECKED_ON || address.startsWith(`${CHECKED_ON}=`),
	);
	if (at < 0) return checkedDay;
	const day =
		argumentsList[at] === CHECKED_ON
			? argumentsList[at + 1]
			: argumentsList[at].slice(CHECKED_ON.length + 1);
	if (!isoDayPattern.test(day ?? "")) {
		process.stderr.write(
			"usage: node scripts/build/render-pages/render-pages.mjs cloudsunset [--checked-on=YYYY-MM-DD]\n",
		);
		return null;
	}
	return day;
};

const build = (checkedOn, buildStamp, pageAssets) => {
	const standing = buildRegisterModel(checkedOn);
	const { icons } = standing;
	const html = renderPageWithRobotsMetadata(
		renderPageWithContentPolicy(
			renderPage({
				presentation: buildRegisterPagePresentation(
					standing,
					checkedOn,
					pageAssets.logos,
				),
				buildStamp,
				navigation: {
					environment: process.env,
					bar: readBarMarkup(PRODUCT_ID, pageAssets.bar),
					foot: buildFootPresentation({ templatePath: pageAssets.foot }),
				},
			}),
		),
		robotsAgents,
	);
	checkFiguresInWords(
		readOwnWords(),
		siteConfig.namesWithFigures,
		writeBuildProblem,
	);
	listPageLabels(html, {
		used: usedWordKeys,
		warn: writeBuildProblem,
		leftBehind,
	});
	// Two scopes label the entry by its place alone, but the closed set maps every value to a word.
	const unusedWordExceptions = ["scope.service", "scope.version"];
	const versionsAhead =
		standing.listVersionsInGroup(VERSION_PERIOD_AHEAD).length;
	const versionsUndated = standing.listVersionsInGroup(
		UNDATED_VERSIONS_GROUP,
	).length;
	if (!standing.periodTiles.length) unusedWordExceptions.push("tile.moveTo");
	if (!versionsUndated) unusedWordExceptions.push("group.noEndDate");
	if (!renames.some((rename) => rename.oldNameNowNames))
		unusedWordExceptions.push("card.oldNameNowNames");
	checkShownWords(readOwnWords(), usedWordKeys, {
		warn: writeBuildProblem,
		apart: unusedWordExceptions,
	});
	const out = join(OUTPUT_FOLDER, PRODUCT_ID, "index.html");
	mkdirSync(join(OUTPUT_FOLDER, PRODUCT_ID), { recursive: true });
	writeFileSync(out, html);
	const rowCount = entries.length + versions.length + renames.length;
	const quarters = [...standing.counts.values()].filter(Boolean).length;
	process.stdout.write(
		`wrote index.html: ${rowCount} rows (${standing.aheadCount} end date set in ${quarters} quarters, ${standing.goneCount} shut down in ${standing.years.length} years, ${standing.undatedCount} no new customers, ${standing.renamed.length} renamed, ${versions.length} versions: ${versionsAhead} ahead, ${versions.length - versionsAhead - versionsUndated} past, ${versionsUndated} undated), rows with an icon ${icons.size}, without one ${rowCount - icons.size} (a letter's tile), ${usedWordKeys.size} words, ${readBuildProblemCount()} problems\n`,
	);
};

export const renderPages = ({
	settings: _settings,
	argumentsList,
	readStamp,
	pageAssets,
}) => {
	const buildStamp = readStamp();
	const checkedOn = resolveRequestedDay(argumentsList);
	if (!checkedOn) return 2;
	build(checkedOn, buildStamp, pageAssets);
	writeLeftOutReport(PRODUCT_ID);
	return Number(readBuildProblemCount() > 0);
};
