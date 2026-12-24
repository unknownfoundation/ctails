// Cloud Sunset's build: writes dist/cloudsunset/index.html as static HTML from the site's data/, locales/ and
// config/, for the day the register was checked, or the day given (it reads no clock),
// checks it, and fails on any problem.
//

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	checkFiguresInWords,
	checkPage,
	checkShownWords,
} from "../../shared/build/page-checks.mjs";
import {
	readBuildProblemCount,
	writeBuildProblem,
} from "../../shared/build/problems.mjs";
import {
	readRobotsAgents,
	writeRobotsMetadata,
} from "../../shared/build/robots.mjs";
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import {
	GROUP_VERSIONS_AHEAD,
	GROUP_VERSIONS_UNDATED,
} from "../consts/register-vocabulary.mjs";
import { aboutWords, readOwnWords, usedWordKeys } from "./locales.mjs";
import { renderPage } from "./page.mjs";
import { siteConfig } from "./page-settings.mjs";
import { OUTPUT_FOLDER } from "./paths.mjs";
import { checkedDay, entries, renames, versions } from "./read-register.mjs";
import { buildRegisterModel } from "./register-model.mjs";

requireWebSearchRules();

const robotsAgents = readRobotsAgents();

// what must not be left on the page: words of settings or credits, a way to a repository
const foundation = new URL(aboutWords.foot.makerAddress);
const leftBehind = [
	"Download this product",
	"Credits",
	foundation.host + foundation.pathname + "/",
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
function parseRequestedDay(argumentsList) {
	const at = argumentsList.findIndex(
		(address) => address === CHECKED_ON || address.startsWith(CHECKED_ON + "="),
	);
	if (at < 0) return checkedDay;
	const day =
		argumentsList[at] === CHECKED_ON
			? argumentsList[at + 1]
			: argumentsList[at].slice(CHECKED_ON.length + 1);
	if (!isoDayPattern.test(day ?? "")) {
		console.error(
			"usage: node scripts/build/render-pages/render-pages.mjs cloudsunset [--checked-on=YYYY-MM-DD]",
		);
		return null;
	}
	return day;
}

function build(checkedOn, buildStamp, pageAssets) {
	const standing = buildRegisterModel(checkedOn);
	const { icons } = standing;
	const html = writeRobotsMetadata(
		renderPage(checkedOn, standing, icons, buildStamp, pageAssets),
		robotsAgents,
	);
	checkFiguresInWords(
		readOwnWords(),
		siteConfig.namesWithFigures,
		writeBuildProblem,
	);
	checkPage(html, {
		used: usedWordKeys,
		warn: writeBuildProblem,
		leftBehind,
	});
	// Two scopes label the entry by its place alone, but the closed set maps every value to a word.
	const unusedWordExceptions = ["scope.service", "scope.version"];
	const versionsAhead =
		standing.listVersionsInGroup(GROUP_VERSIONS_AHEAD).length;
	const versionsUndated = standing.listVersionsInGroup(
		GROUP_VERSIONS_UNDATED,
	).length;
	if (!standing.groups.some((group) => group.last > checkedOn))
		unusedWordExceptions.push("tile.moveTo");
	if (!versionsUndated) unusedWordExceptions.push("group.noEndDate");
	if (!renames.some((rename) => rename.oldNameNowNames))
		unusedWordExceptions.push("card.oldNameNowNames");
	checkShownWords(readOwnWords(), usedWordKeys, {
		warn: writeBuildProblem,
		apart: unusedWordExceptions,
	});
	const out = join(OUTPUT_FOLDER, siteConfig.productId, "index.html");
	mkdirSync(join(OUTPUT_FOLDER, siteConfig.productId), { recursive: true });
	writeFileSync(out, html);
	const rowCount = entries.length + versions.length + renames.length;
	const quarters = [...standing.counts.values()].filter(Boolean).length;
	console.log(
		`wrote index.html: ${rowCount} rows (${standing.aheadCount} end date set in ${quarters} quarters, ` +
			`${standing.goneCount} shut down in ${standing.years.length} years, ${standing.undatedCount} no new customers, ` +
			`${standing.renamed.length} renamed, ${versions.length} versions: ${versionsAhead} ahead, ` +
			`${versions.length - versionsAhead - versionsUndated} past, ${versionsUndated} undated), rows with an icon ${icons.size}, ` +
			`without one ${rowCount - icons.size} (a letter's tile), ${usedWordKeys.size} words, ${readBuildProblemCount()} problems`,
	);
}

export function renderPages(
	_settings,
	argumentsList = [],
	readStamp,
	pageAssets,
) {
	const buildStamp = readStamp();
	const checkedOn = parseRequestedDay(argumentsList);
	if (!checkedOn) return 2;
	build(checkedOn, buildStamp, pageAssets);
	return readBuildProblemCount() ? 1 : 0;
}
