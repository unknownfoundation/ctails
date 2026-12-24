// Forest renders its pages from the locale words, review records and gameplay settings. The build uses no clock.
import { ICON_DIRECTORY } from "../../shared/consts/icon-paths.mjs";
import { FAMILY_OUTPUT_FOLDER } from "../../shared/build/places.mjs";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { renderPageWithContentPolicy } from "../../shared/build/content-policy.mjs";
import { formatPartRegistration } from "../../shared/build/packed-parts.mjs";
import {
	checkFiguresInWords,
	checkShownWords,
	listPageLabels,
} from "../../shared/build/page-checks.mjs";
import {
	readBuildProblemCount,
	writeBuildProblem,
} from "../../shared/build/problems.mjs";
import { resolveParts } from "../../shared/build/resolve-parts.mjs";
import {
	isReviewAddressMode,
	REVIEW_CASES_FILE,
} from "../../shared/build/review-addresses.mjs";
import {
	readRobotsAgents,
	renderPageWithRobotsMetadata,
} from "../../shared/build/robots.mjs";
import { writeLeftOutReport } from "../../shared/build/left-out-report.mjs";
import { requireServiceIconAsset } from "../../shared/build/service-icon.mjs";
import { ROOT } from "../../shared/build/source-files.mjs";
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import { compareText } from "../../shared/compare-text.mjs";
import {
	END_PART,
	HOME_PAGE,
	PARTS_DIRECTORY,
	QUESTION_PART,
	TABLE_PART,
} from "../consts/resource-addresses.mjs";
import { SOUND_FILE } from "./config.mjs";
import { services } from "./content/content.mjs";
import { renderServiceLetterTile } from "./content/drawings.mjs";
import { ownWords, used } from "./content/locales.mjs";
import { readForestPageRegistry } from "./content/page-addresses.mjs";
import { config, sounds } from "./content/page-settings.mjs";
import { readPageInputs } from "./page-inputs.mjs";
import {
	HOME_ADDRESS,
	PAGE_DIR,
	PRODUCT_ID,
	REPOSITORY_ROOT,
	siteSourceFolder,
} from "./paths.mjs";
import { endReviews } from "./review-states/end-reviews.mjs";
import { buildReviewTables } from "./review-states/table-reviews.mjs";
import { buildPages, buildParts } from "./templates/compose-pages.mjs";

// The system’s choice specimen reads these words from Forest’s locale.
const notInSight = ["hint.none", "question.owner"];

const buildPageParts = (pageAssets, reviewAddresses) => {
	const contents = buildParts(pageAssets);
	const reviewStates = readForestPageRegistry().states;
	const addresses = [
		...reviewStates,
		...(reviewAddresses
			? endReviews.map(({ state }) => ({
					page: HOME_ADDRESS,
					state,
				}))
			: []),
	];
	Object.assign(contents, buildReviewTables(addresses));
	return contents;
};

const writeDeferredIcons = (contents, manifest, iconFolder) => {
	const deferredIcons = new Set();
	const listDeferredIcons = (value) => {
		if (typeof value === "string") {
			for (const [, path] of value.matchAll(
				new RegExp(
					String.raw`<img\b[^>]*\ssrc="\.\.\/(${FAMILY_OUTPUT_FOLDER}/${ICON_DIRECTORY}/[^"#?]+\.svg)"`,
					"g",
				),
			))
				deferredIcons.add(path);
		} else if (value && typeof value === "object")
			Object.values(value).forEach(listDeferredIcons);
	};
	listDeferredIcons(contents);
	for (const { id, icon, iconFile, iconLetter } of services) {
		const path = `${FAMILY_OUTPUT_FOLDER}/${ICON_DIRECTORY}/${icon}.svg`;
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
};

const writePageParts = (contents) => {
	const folder = join(PAGE_DIR, PARTS_DIRECTORY);
	mkdirSync(folder, { recursive: true });
	for (const [name, content] of Object.entries(contents)) {
		const registration = formatPartRegistration(name, content);
		writeFileSync(join(folder, `${name}.js`), registration);
	}
};

const checkRenderedWords = (built, contents) => {
	const labels = new Set();
	const checkPageMarkup = (name, html) => {
		for (const key of listPageLabels(html, {
			used,
			warn: writeBuildProblem,
			name,
		}))
			labels.add(key);
	};
	for (const [name, html] of Object.entries(built)) checkPageMarkup(name, html);
	const shell = built[HOME_PAGE];
	checkPageMarkup(
		"table",
		shell +
			contents[TABLE_PART].art +
			contents[TABLE_PART].board +
			contents[TABLE_PART].cover,
	);
	checkPageMarkup(
		"question",
		contents[QUESTION_PART].markup + contents[QUESTION_PART].pieces.timer,
	);
	checkPageMarkup("end", shell + contents[END_PART].markup);
	checkShownWords(ownWords(), used, {
		warn: writeBuildProblem,
		apart: notInSight,
	});
	return labels;
};

const formatKibibytes = (html) => (Buffer.byteLength(html) / 1024).toFixed(1);

export function* renderPages({
	settings: manifest,
	argumentsList: _argumentsList,
	readStamp,
	pageAssets,
}) {
	const buildStamp = readStamp();
	const reviewAddresses = isReviewAddressMode(process.env);
	readPageInputs();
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
	writeLeftOutReport(PRODUCT_ID);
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
	process.stdout.write(
		`${PRODUCT_ID}: ${Object.entries(built)
			.map(([pageName, html]) => `${pageName} ${formatKibibytes(html)} KB`)
			.join(
				", ",
			)} written, ${labels.size} words in sight, ${readBuildProblemCount()} problems\n`,
	);
	return Number(readBuildProblemCount() > 0);
}
