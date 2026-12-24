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
	writeRobotsMeta,
} from "../../shared/build/robots.mjs";
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import {
	GROUP_VERSIONS_AHEAD,
	GROUP_VERSIONS_UNDATED,
} from "../consts/register-vocabulary.mjs";
import { ABOUT_WORDS, readOwnWords, usedWordKeys } from "./locales.mjs";
import { renderPage } from "./page.mjs";
import { SITE_CONFIG } from "./page-settings.mjs";
import { OUTPUT_FOLDER } from "./paths.mjs";
import { CHECKED_DAY, ENTRIES, RENAMES, VERSIONS } from "./read-register.mjs";
import { buildRegisterModel } from "./register-model.mjs";

requireWebSearchRules();

const ROBOTS_AGENTS = readRobotsAgents();

// what must not be left on the page: words of settings or credits, a way to a repository
const foundation = new URL(ABOUT_WORDS.foot.makerAddress);
const LEFT_BEHIND = [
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
const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// the day of the check the page stands on: the day the register was checked, or another given as
// --checked-on=YYYY-MM-DD (or --checked-on YYYY-MM-DD)
function parseRequestedDay(args) {
	const at = args.findIndex(
		(a) => a === CHECKED_ON || a.startsWith(CHECKED_ON + "="),
	);
	if (at < 0) return CHECKED_DAY;
	const day =
		args[at] === CHECKED_ON
			? args[at + 1]
			: args[at].slice(CHECKED_ON.length + 1);
	if (!ISO_DAY_PATTERN.test(day ?? "")) {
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
	const html = writeRobotsMeta(
		renderPage(checkedOn, standing, icons, buildStamp, pageAssets),
		ROBOTS_AGENTS,
	);
	checkFiguresInWords(
		readOwnWords(),
		SITE_CONFIG.namesWithFigures,
		writeBuildProblem,
	);
	checkPage(html, {
		used: usedWordKeys,
		warn: writeBuildProblem,
		leftBehind: LEFT_BEHIND,
	});
	// Two scopes label the entry by its place alone, but the closed set maps every value to a word.
	const unusedWordExceptions = ["scope.service", "scope.version"];
	const versionsAhead = standing.versionsIn(GROUP_VERSIONS_AHEAD).length;
	const versionsUndated = standing.versionsIn(GROUP_VERSIONS_UNDATED).length;
	if (!standing.groups.some((g) => g.last > checkedOn))
		unusedWordExceptions.push("tile.moveTo");
	if (!versionsUndated) unusedWordExceptions.push("group.noEndDate");
	if (!RENAMES.some((r) => r.oldNameNowNames))
		unusedWordExceptions.push("card.oldNameNowNames");
	checkShownWords(readOwnWords(), usedWordKeys, {
		warn: writeBuildProblem,
		apart: unusedWordExceptions,
	});
	const out = join(OUTPUT_FOLDER, SITE_CONFIG.productId, "index.html");
	mkdirSync(join(OUTPUT_FOLDER, SITE_CONFIG.productId), { recursive: true });
	writeFileSync(out, html);
	const rowCount = ENTRIES.length + VERSIONS.length + RENAMES.length;
	const quarters = [...standing.counts.values()].filter(Boolean).length;
	console.log(
		`wrote index.html: ${rowCount} rows (${standing.aheadCount} end date set in ${quarters} quarters, ` +
			`${standing.goneCount} shut down in ${standing.years.length} years, ${standing.undatedCount} no new customers, ` +
			`${standing.renamed.length} renamed, ${VERSIONS.length} versions: ${versionsAhead} ahead, ` +
			`${VERSIONS.length - versionsAhead - versionsUndated} past, ${versionsUndated} undated), rows with an icon ${icons.size}, ` +
			`without one ${rowCount - icons.size} (a letter's tile), ${usedWordKeys.size} words, ${readBuildProblemCount()} problems`,
	);
}

export function renderPages(_settings, args = [], readStamp, pageAssets) {
	const buildStamp = readStamp();
	const checkedOn = parseRequestedDay(args);
	if (!checkedOn) return 2;
	build(checkedOn, buildStamp, pageAssets);
	return readBuildProblemCount() ? 1 : 0;
}
