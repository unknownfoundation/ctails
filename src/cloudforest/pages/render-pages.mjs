// Forest renders its pages from the locale words, review records and gameplay settings. The build uses no clock.
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";
import { requireWebSearchRules } from "../../../scripts/build/web-search-words.mjs";
import { constants, gzipSync } from "node:zlib";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { ownWords, used } from "./locales.mjs";
import { warn, problems } from "../../../scripts/build/problems.mjs";
import { PARTS_DIRECTORY } from "./resource-addresses.mjs";
import { SOUND_FILE } from "./config.mjs";
import { APP, PAGE_DIR, SOURCE_ROOT } from "./paths.mjs";
import { renderServiceLetterTile } from "./drawings.mjs";
import { SERVICES } from "./content.mjs";
import { CONFIG, SOUNDS } from "./page-settings.mjs";
import { initializePageInputs } from "./page-inputs.mjs";
import { pages, parts } from "./pages.mjs";
import { endReviews } from "./end-reviews.mjs";
import { buildReviewTables } from "./table-reviews.mjs";
import { buildBoardReviewParts } from "./board-review-parts.mjs";
import { GAME } from "../engine/offer.mjs";
import {
	checkPage,
	figuresInWords,
	wordsShown,
} from "../../../scripts/build/page-checks.mjs";
import { soundScript, soundsPlayed } from "../../../scripts/build/sound.mjs";
import { requireServiceIconAsset } from "../../../scripts/build/service-icon.mjs";
import { resolveParts } from "../../../scripts/build/parts.mjs";
import { ROOT } from "../../../scripts/build/places.mjs";
import {
	browserBundle,
	browserModulePaths,
} from "../../../scripts/build/browser-bundle.mjs";
import { renderScreenStyles } from "../../../scripts/build/css.mjs";
import { buildStamp } from "../../../scripts/build/build-stamp.mjs";
import {
	addRobotsMeta,
	readRobotsAgents,
} from "../../../scripts/build/robots.mjs";

import {
	REVIEW_ADDRESSES,
	REVIEW_CASES_FILE,
} from "../../../scripts/build/review-addresses.mjs";

// The system’s choice specimen reads these words from Forest’s locale.
const NOT_IN_SIGHT = ["hint.none", "question.owner"];

export async function renderPages(manifest) {
	initializePageInputs();
	requireWebSearchRules();
	const robotsAgents = readRobotsAgents();
	figuresInWords(ownWords(), CONFIG.namesWithFigures, warn);
	const built = Object.fromEntries(
		Object.entries(
			pages({ reviewAddresses: REVIEW_ADDRESSES, buildStamp }),
		).map(([name, html]) => [name, addRobotsMeta(html, robotsAgents)]),
	);
	const contents = buildPageParts();
	const partFiles = resolveParts(ROOT, "cloudforest", manifest.parts).files.map(
		(file) => file.name,
	);
	if (Object.keys(contents).sort().join() !== partFiles.sort().join())
		warn("The built parts differ from the manifest");

	mkdirSync(PAGE_DIR, { recursive: true });
	const labels = checkRenderedWords(built, contents);

	// the sound, one file that plays alone (the design system's sheet of sounds loads it as it is): the family's sound with
	// this site's settings; every sound the page's script plays, by its name or by a constant that holds it, is one the
	// settings hold
	soundsPlayed(manifest.scripts, SOUNDS, warn, SOURCE_ROOT);
	const sound = soundScript({
		title: "Cloud Forest's sound",
		settingsFile: join(APP, "config/sounds.json"),
		api: "forestSound",
	});

	if (!problems) {
		if (!REVIEW_ADDRESSES)
			rmSync(join(PAGE_DIR, REVIEW_CASES_FILE), { force: true });
		writeDeferredIcons(contents, manifest);
		const deferred = manifest.scripts.deferred;
		browserModulePaths(ROOT, deferred.entry);
		const { text } = browserBundle(ROOT, {
			contents:
				'import { startBoardViews } from "./' +
				deferred.entry +
				'"; startBoardViews();',
			output: deferred.out,
		});
		writeFileSync(join(ROOT, "dist", deferred.out), text);
		writePageParts(contents);
		for (const [file, sheet] of await renderScreenStyles(manifest, ROOT))
			writeFileSync(join(PAGE_DIR, file), sheet);
		for (const [page, html] of Object.entries(built))
			writeFileSync(join(PAGE_DIR, page), html);
		writeFileSync(join(PAGE_DIR, SOUND_FILE), sound);
	}
	const formatKibibytes = (html) => (Buffer.byteLength(html) / 1024).toFixed(1);
	console.log(
		`cloudforest: ${Object.entries(built)
			.map(([pageName, html]) => `${pageName} ${formatKibibytes(html)} KB`)
			.join(
				", ",
			)} written, ${labels.size} words in sight, ${problems} problems`,
	);
	return problems ? 1 : 0;
}

function buildPageParts() {
	const contents = parts();
	const reviewStates = JSON.parse(
		openSourceFiles(SOURCE_ROOT).read(join(APP, "pages.json")),
	).states;
	const addresses = [
		...reviewStates,
		...(REVIEW_ADDRESSES
			? endReviews.map(({ state }) => ({
					page: "cloudforest/index.html",
					state,
				}))
			: []),
	];
	Object.assign(contents, buildReviewTables(addresses));
	const flashPositions = buildBoardReviewParts(
		addresses.filter(
			(row) => new URLSearchParams(row.state).get("game") === GAME.flash,
		),
	)["review-flash"];
	contents["review-flash"] = gzipSync(JSON.stringify(flashPositions), {
		level: constants.Z_BEST_COMPRESSION,
	}).toString("base64");
	return contents;
}

function writeDeferredIcons(contents, manifest) {
	const deferredIcons = new Set();
	function collectIcons(value) {
		if (typeof value === "string") {
			for (const [, path] of value.matchAll(
				/<img\b[^>]*\ssrc="\.\.\/(shared\/icons\/[^"#?]+\.svg)"/g,
			))
				deferredIcons.add(path);
		} else if (value && typeof value === "object")
			Object.values(value).forEach(collectIcons);
	}
	collectIcons(contents);
	for (const { id, icon, iconFile, iconLetter } of SERVICES) {
		const path = "shared/icons/" + icon + ".svg";
		if (!deferredIcons.has(path)) continue;
		if (iconFile !== null) requireServiceIconAsset(SOURCE_ROOT, iconFile, id);
		if (iconLetter !== null) {
			const file = join(PAGE_DIR, "..", path);
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, renderServiceLetterTile(iconLetter));
		}
	}
	writeFileSync(
		join(PAGE_DIR, manifest.dist.deferredFiles),
		JSON.stringify([...deferredIcons].sort()) + "\n",
	);
}

function writePageParts(contents) {
	const folder = join(PAGE_DIR, PARTS_DIRECTORY);
	mkdirSync(folder, { recursive: true });
	for (const [name, content] of Object.entries(contents)) {
		const registration =
			"window.CTales.parts.register(" +
			JSON.stringify(name) +
			"," +
			JSON.stringify(content) +
			");\n";
		writeFileSync(join(folder, name + ".js"), registration);
	}
}

function checkRenderedWords(built, contents) {
	const labels = new Set();
	function checkPageMarkup(name, html) {
		for (const key of checkPage(html, { used, warn, name })) labels.add(key);
	}
	for (const [name, html] of Object.entries(built)) checkPageMarkup(name, html);
	const shell = built["index.html"];
	for (const game of CONFIG.games) {
		checkPageMarkup(
			game,
			shell +
				contents.table.art +
				contents.table.board +
				contents.table.cover +
				contents["rules-" + game],
		);
	}
	checkPageMarkup(
		"question",
		contents["game-last-card"].markup + contents["game-last-card"].pieces.timer,
	);
	checkPageMarkup("end", shell + contents.end.markup);
	wordsShown(ownWords(), used, warn, NOT_IN_SIGHT);
	return labels;
}

if (import.meta.main) {
	const { readSiteBuild } = await import("../../../scripts/build/places.mjs");
	process.exitCode = await renderPages(
		readSiteBuild("cloudforest"),
		process.argv.slice(2),
	);
}
