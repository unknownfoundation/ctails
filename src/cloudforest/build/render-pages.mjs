import { compareText } from "../../shared/compare-text.mjs";
import { writeLeftOutReport } from "../../shared/build/select-held-records.mjs";
// Forest renders its pages from the locale words, review records and gameplay settings. The build uses no clock.
import {
	buildSourceFileReader,
	ROOT,
} from "../../shared/build/source-files.mjs";
import { renderPageWithContentPolicy } from "../../shared/build/content-policy.mjs";
import { readPageRegistry } from "../../shared/build/read-page-registry.mjs";
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import {
	formatPackedJson,
	formatPartRegistration,
} from "../../shared/build/packed-parts.mjs";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { ownWords, used } from "./content/locales.mjs";
import {
	writeBuildProblem,
	readBuildProblemCount,
} from "../../shared/build/problems.mjs";
import { PARTS_DIRECTORY } from "../consts/resource-addresses.mjs";
import { SOUND_FILE } from "./config.mjs";
import { siteSourceFolder, PAGE_DIR, REPOSITORY_ROOT } from "./paths.mjs";
import { renderServiceLetterTile } from "./content/drawings.mjs";
import { services } from "./content/content.mjs";
import { config, sounds } from "./content/page-settings.mjs";
import { startPageInputs } from "./page-inputs.mjs";
import { buildPages, buildParts } from "./templates/compose-pages.mjs";
import { endReviews } from "./review-states/end-reviews.mjs";
import { buildReviewTables } from "./review-states/table-reviews.mjs";
import { buildBoardReviewParts } from "./review-states/board-review-parts.mjs";
import { GAME } from "../consts/game-vocabulary.mjs";
import {
	listPageLabels,
	checkFiguresInWords,
	checkShownWords,
} from "../../shared/build/page-checks.mjs";
import { requireServiceIconAsset } from "../../shared/build/service-icon.mjs";
import { resolveParts } from "../../shared/build/resolve-parts.mjs";

import {
	renderPageWithRobotsMetadata,
	readRobotsAgents,
} from "../../shared/build/robots.mjs";

import {
	isReviewAddressMode,
	REVIEW_CASES_FILE,
} from "../../shared/build/review-addresses.mjs";

// The system’s choice specimen reads these words from Forest’s locale.
const notInSight = ["hint.none", "question.owner"];

export function* renderPages({
	settings: manifest,
	argumentsList: _argumentsList,
	readStamp,
	pageAssets,
}) {
	const buildStamp = readStamp();
	const reviewAddresses = isReviewAddressMode(process.env);
	startPageInputs();
	requireWebSearchRules();
	const robotsAgents = readRobotsAgents();
	checkFiguresInWords(ownWords(), config.namesWithFigures, writeBuildProblem);
	const built = Object.fromEntries(
		Object.entries(buildPages({ reviewAddresses, buildStamp, pageAssets })).map(
			([name, html]) => [
				name,
				renderPageWithRobotsMetadata(
					renderPageWithContentPolicy(html),
					robotsAgents,
				),
			],
		),
	);
	const contents = buildPageParts(pageAssets, reviewAddresses);
	// The stages that follow read the report, and so does the declaration of the parts below.
	writeLeftOutReport("cloudforest");
	const partFiles = resolveParts(
		ROOT,
		manifest.parts,
		manifest.distributionFolder,
	).files.map((file) => file.name);
	if (
		Object.keys(contents).sort(compareText).join() !==
		partFiles.sort(compareText).join()
	)
		writeBuildProblem("The built parts differ from the manifest");

	mkdirSync(PAGE_DIR, { recursive: true });
	const labels = checkRenderedWords(built, contents);

	const sound = yield {
		kind: "sound",
		scripts: manifest.scripts,
		settings: sounds,
		root: REPOSITORY_ROOT,
		options: {
			title: "Cloud Forest's sound",
			settingsFile: join(siteSourceFolder, "config/sounds.mjs"),
			api: "forestSound",
		},
	};

	if (readBuildProblemCount() === 0) {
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
	process.stdout.write(
		`cloudforest: ${Object.entries(built)
			.map(([pageName, html]) => `${pageName} ${formatKibibytes(html)} KB`)
			.join(
				", ",
			)} written, ${labels.size} words in sight, ${readBuildProblemCount()} problems\n`,
	);
	return Number(readBuildProblemCount() > 0);
}

function buildPageParts(pageAssets, reviewAddresses) {
	const contents = buildParts(pageAssets);
	const reviewStates = readPageRegistry(
		join(siteSourceFolder, "page-registry.mjs"),
		buildSourceFileReader(REPOSITORY_ROOT).read,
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
	contents["review-flash"] = formatPackedJson(flashPositions);
	return contents;
}

function writeDeferredIcons(contents, manifest, iconFolder) {
	const deferredIcons = new Set();
	function listDeferredIcons(value) {
		if (typeof value === "string") {
			for (const [, path] of value.matchAll(
				/<img\b[^>]*\ssrc="\.\.\/(shared\/icons\/[^"#?]+\.svg)"/g,
			))
				deferredIcons.add(path);
		} else if (value && typeof value === "object")
			Object.values(value).forEach(listDeferredIcons);
	}
	listDeferredIcons(contents);
	for (const { id, icon, iconFile, iconLetter } of services) {
		const path = `shared/icons/${icon}.svg`;
		if (!deferredIcons.has(path)) continue;
		if (iconFile !== null)
			requireServiceIconAsset(
				REPOSITORY_ROOT,
				{ file: iconFile, id },
				iconFolder,
			);
		if (iconLetter !== null) {
			const file = join(PAGE_DIR, "..", path);
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, renderServiceLetterTile(iconLetter));
		}
	}
	writeFileSync(
		join(PAGE_DIR, manifest.dist.deferredFiles),
		`${JSON.stringify([...deferredIcons].sort(compareText))}\n`,
	);
}

function writePageParts(contents) {
	const folder = join(PAGE_DIR, PARTS_DIRECTORY);
	mkdirSync(folder, { recursive: true });
	for (const [name, content] of Object.entries(contents)) {
		const registration = formatPartRegistration(name, content);
		writeFileSync(join(folder, `${name}.js`), registration);
	}
}

function checkRenderedWords(built, contents) {
	const labels = new Set();
	function checkPageMarkup(name, html) {
		for (const key of listPageLabels(html, {
			used,
			warn: writeBuildProblem,
			name,
		}))
			labels.add(key);
	}
	for (const [name, html] of Object.entries(built)) checkPageMarkup(name, html);
	const shell = built["index.html"];
	for (const game of config.games) {
		checkPageMarkup(
			game,
			shell +
				contents.table.art +
				contents.table.board +
				contents.table.cover +
				contents[`rules-${game}`],
		);
	}
	checkPageMarkup(
		"question",
		contents["game-last-card"].markup + contents["game-last-card"].pieces.timer,
	);
	checkPageMarkup("end", shell + contents.end.markup);
	checkShownWords(ownWords(), used, {
		warn: writeBuildProblem,
		apart: notInSight,
	});
	return labels;
}
