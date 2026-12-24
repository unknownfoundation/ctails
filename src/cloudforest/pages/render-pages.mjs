// Forest renders its pages from the locale words, review records and gameplay settings. The build uses no clock.
import {
	buildSourceFileReader,
	ROOT,
} from "../../shared/build/source-files.mjs";
import { readSourceRecord } from "../../shared/build/source-record.mjs";
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import { constants, gzipSync } from "node:zlib";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { ownWords, used } from "./locales.mjs";
import {
	writeBuildProblem,
	readBuildProblemCount,
} from "../../shared/build/problems.mjs";
import { PARTS_DIRECTORY } from "../consts/resource-addresses.mjs";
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
import { GAME } from "../consts/game-vocabulary.mjs";
import {
	checkPage,
	checkFiguresInWords,
	checkShownWords,
} from "../../shared/build/page-checks.mjs";
import { requireServiceIconAsset } from "../../shared/build/service-icon.mjs";
import { resolveParts } from "../../shared/build/resolve-parts.mjs";

import {
	writeRobotsMeta,
	readRobotsAgents,
} from "../../shared/build/robots.mjs";

import {
	isReviewAddressMode,
	REVIEW_CASES_FILE,
} from "../../shared/build/review-addresses.mjs";

// The system’s choice specimen reads these words from Forest’s locale.
const NOT_IN_SIGHT = ["hint.none", "question.owner"];

export function* renderPages(manifest, _args, readStamp, pageAssets) {
	const buildStamp = readStamp();
	const reviewAddresses = isReviewAddressMode(process.env);
	initializePageInputs();
	requireWebSearchRules();
	const robotsAgents = readRobotsAgents();
	checkFiguresInWords(ownWords(), CONFIG.namesWithFigures, writeBuildProblem);
	const built = Object.fromEntries(
		Object.entries(pages({ reviewAddresses, buildStamp, pageAssets })).map(
			([name, html]) => [name, writeRobotsMeta(html, robotsAgents)],
		),
	);
	const contents = buildPageParts(pageAssets, reviewAddresses);
	const partFiles = resolveParts(
		ROOT,
		manifest.parts,
		manifest.distributionFolder,
	).files.map((file) => file.name);
	if (Object.keys(contents).sort().join() !== partFiles.sort().join())
		writeBuildProblem("The built parts differ from the manifest");

	mkdirSync(PAGE_DIR, { recursive: true });
	const labels = checkRenderedWords(built, contents);

	const sound = yield {
		kind: "sound",
		scripts: manifest.scripts,
		settings: SOUNDS,
		root: SOURCE_ROOT,
		options: {
			title: "Cloud Forest's sound",
			settingsFile: join(APP, "config/sounds.mjs"),
			api: "forestSound",
		},
	};

	if (!readBuildProblemCount()) {
		if (!reviewAddresses)
			rmSync(join(PAGE_DIR, REVIEW_CASES_FILE), { force: true });
		writeDeferredIcons(contents, manifest, pageAssets.awsIcons);
		const deferred = manifest.scripts.deferred;
		const text = yield {
			kind: "deferred",
			root: ROOT,
			entry: deferred.entry,
			options: {
				contents:
					'import { startBoardViews } from "./' +
					deferred.entry +
					'"; startBoardViews();',
				output: deferred.out,
			},
		};
		writeFileSync(join(ROOT, "dist", deferred.out), text);
		writePageParts(contents);
		const sheets = yield { kind: "screenStyles", manifest, root: ROOT };
		for (const [file, sheet] of sheets)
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
			)} written, ${labels.size} words in sight, ${readBuildProblemCount()} problems`,
	);
	return readBuildProblemCount() ? 1 : 0;
}

function buildPageParts(pageAssets, reviewAddresses) {
	const contents = parts(pageAssets);
	const reviewStates = readSourceRecord(
		buildSourceFileReader(SOURCE_ROOT).read(join(APP, "pages.mjs")),
	).states;
	const addresses = [
		...reviewStates,
		...(reviewAddresses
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

function writeDeferredIcons(contents, manifest, iconFolder) {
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
		if (iconFile !== null)
			requireServiceIconAsset(SOURCE_ROOT, { file: iconFile, id }, iconFolder);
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
		for (const key of checkPage(html, { used, warn: writeBuildProblem, name }))
			labels.add(key);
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
	checkShownWords(ownWords(), used, {
		warn: writeBuildProblem,
		apart: NOT_IN_SIGHT,
	});
	return labels;
}
