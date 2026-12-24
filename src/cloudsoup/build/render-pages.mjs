import { writeLeftOutReport } from "../../shared/build/select-held-records.mjs";
// Soup builds static pages from its generated index, area and card records, configuration and locale words.

import { renderPageWithContentPolicy } from "../../shared/build/content-policy.mjs";
import { PAGE_CONFIG } from "./config.mjs";
import {
	mkdirSync,
	readdirSync,
	statSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, posix, relative, sep } from "node:path";
import {
	checkFiguresInWords,
	listPageLabels,
	checkShownWords,
} from "../../shared/build/page-checks.mjs";
import {
	readBuildProblemCount,
	writeBuildProblem,
} from "../../shared/build/problems.mjs";
import {
	readRobotsAgents,
	renderPageWithRobotsMetadata,
} from "../../shared/build/robots.mjs";
import { requireWebSearchRules } from "../../shared/build/web-search-words.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { VIEW_AREA, VIEW_CARD } from "../consts/views.mjs";
import {
	AREA_FORM_BRIEF,
	AREA_FORM_EMPTY,
	AREA_FORM_FULL,
} from "../engine/area-services.mjs";
import {
	listOrderedReferencePages,
	resolveAdjacentCards,
} from "../features/reference/reference.mjs";
import { readOwnWords, renderWord, usedWordKeys } from "./content/locales.mjs";
import { renderPage } from "./templates/page.mjs";
import { siteConfig } from "./content/page-settings.mjs";
import {
	buildAreaPagePath,
	buildCardPagePath,
	homePage,
	OUTPUT_FOLDER,
} from "./paths.mjs";
import { reference } from "./templates/presentation.mjs";
import {
	areas,
	requireReferenceIcons,
	emptyGroups,
	groupById,
	homeArea,
	siteIdentity,
} from "./content/read-reference.mjs";
import { buildSearchPayload } from "./content/search-index.mjs";

requireWebSearchRules();

const robotsAgents = readRobotsAgents();

// what a person may want to copy is not the inside of a button or a summary longer than this
const BUTTON_WORDS_MAX = 40;
// The System sheet resolves this locale pointer when it draws its own quote example.
const systemWords = ["quote.awsText"];
// The value’s form determines which label gives it context.
const shownWithTheData = [
	"credits.atkinson",
	"credits.attributionLicence",
	"credits.besley",
	"credits.faces",
	"credits.fraunces",
	"credits.fredoka",
	"credits.iconsPackage",
	"credits.mitLicence",
	"credits.outfit",
	"credits.sourceSerif",
	"format.external",
	"format.figureUnit",
	"format.headingUnit",
	"service.announced",
	"service.closedToNew",
	"service.checkedOn",
	"status.announced",
	"overview.formerly",
	"credits.assetChecked",
	"credits.awsGlossary",
];
// what must not be left on a page: a sample mark in sight, words of settings or credits, a link to a repository (its
// name alone as a link's words), a marker of a gap the content fills
const leftBehind = [
	'class="tag',
	"Download this product",
	"Credits<",
	">Credits",
	">GitHub<",
	"Star on",
	"Open an issue",
	"settings-open",
	"areas-open",
	"lifecycle entry",
	"the path in the console",
	"the page’s licence",
];
const siteFolder = join(OUTPUT_FOLDER, "cloudsoup");
const pageFile = /\.html$/;

// the main of an area's page in the form its data takes
function renderAreaMain(area, pagePath) {
	switch (area.form) {
		case AREA_FORM_FULL:
			return reference.renderOverview(area, pagePath);
		case AREA_FORM_BRIEF:
			return reference.renderBriefArea(area, pagePath);
		case AREA_FORM_EMPTY:
			return reference.renderEmptyArea(area, pagePath);
		default:
			throw new Error(
				`build: the area ${area.id} has the form ${area.form}, which no page draws`,
			);
	}
}

const formatPageTitle = (page) =>
	renderWord("site.pageTitle", {
		fill: { page, site: formatHtmlText(siteIdentity.name.text) },
	});

// Each page supplies its address, view kind, area, optional card and steps, title, optional description and main markup.
function buildSitePages() {
	const views = listOrderedReferencePages(areas);
	const pages = views.map((view) => {
		if (view.kind === VIEW_AREA) {
			const pagePath = buildAreaPagePath(view.area.id);
			return {
				at: pagePath,
				kind: VIEW_AREA,
				area: view.area,
				card: null,
				title: formatPageTitle(formatHtmlText(view.area.name.text)),
				main: renderAreaMain(view.area, pagePath),
			};
		}
		if (view.kind === VIEW_CARD) {
			const pagePath = buildCardPagePath(view.area.id, view.card.id);
			return {
				at: pagePath,
				kind: VIEW_CARD,
				area: view.area,
				card: view.card,
				steps: resolveAdjacentCards(views, {
					kind: VIEW_CARD,
					id: view.card.id,
				}),
				title: renderWord("site.cardTitle", {
					fill: {
						card: formatHtmlText(view.card.name.text),
						area: formatHtmlText(view.area.name.text),
						site: formatHtmlText(siteIdentity.name.text),
					},
				}),
				main: reference.renderServiceCard({
					service: view.card,
					area: view.area,
					path: pagePath,
					group: groupById.get(view.card.group),
				}),
			};
		}
		throw new Error(
			`build: a view of the kind ${view.kind}, which no page draws`,
		);
	});
	// The site root opens the configured area's overview so both addresses show the same cards.
	const home = {
		at: homePage,
		kind: VIEW_AREA,
		area: homeArea,
		card: null,
		title: formatPageTitle(formatHtmlText(homeArea.name.text)),
		description: renderWord("site.description"),
		main: renderAreaMain(homeArea, homePage),
	};
	if (homeArea.form !== AREA_FORM_FULL)
		throw new Error(
			`config/site.mjs: area ${siteConfig.area} has no overview of groups for the site's address`,
		);
	return [home, ...pages];
}

// the pages a build wrote before, under the site's folder of dist/, each a path under the built root
function listBuiltPages(folder) {
	return readdirSync(folder).flatMap((name) => {
		const path = join(folder, name);
		if (statSync(path).isDirectory()) return listBuiltPages(path);
		return pageFile.test(name)
			? [relative(OUTPUT_FOLDER, path).split(sep).join("/")]
			: [];
	});
}

// the words a button or a summary of a page shows, as a reader copies them
const formatControlText = (html) =>
	html
		.replace(/<[^>]+>/g, "")
		.replace(/&[a-z]+;/g, " ")
		.replace(/\s+/g, " ")
		.trim();

export function renderPages({
	settings: _manifest,
	argumentsList: _argumentsList,
	readStamp,
	pageAssets,
}) {
	requireReferenceIcons(pageAssets.awsIcons);
	const buildStamp = readStamp();
	checkFiguresInWords(
		readOwnWords(),
		siteConfig.namesWithFigures,
		writeBuildProblem,
	);
	const written = new Set();
	let bytes = 0;
	for (const view of buildSitePages()) {
		const html = renderPageWithRobotsMetadata(
			renderPageWithContentPolicy(
				renderPage({
					view,
					folder: posix.dirname(view.at),
					buildStamp,
					pageAssets,
				}),
			),
			robotsAgents,
		);
		listPageLabels(html, {
			used: usedWordKeys,
			warn: writeBuildProblem,
			name: view.at,
			leftBehind,
		});
		// the steps' names stand in the page; a button's or a summary's words longer than a person would copy are a problem
		for (const [, inner] of html.matchAll(
			/<(?:button|summary)\b[^>]*>([\s\S]*?)<\/(?:button|summary)>/g,
		)) {
			const words = formatControlText(inner);
			if (words.length > BUTTON_WORDS_MAX)
				writeBuildProblem(
					`${view.at}: a button or summary of more than ${BUTTON_WORDS_MAX} characters: ${words.slice(0, 60)}`,
				);
		}
		const file = join(OUTPUT_FOLDER, view.at);
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, html);
		written.add(view.at);
		bytes += Buffer.byteLength(html);
	}
	const partFolder = join(OUTPUT_FOLDER, PAGE_CONFIG.parts.out);
	const partName = PAGE_CONFIG.parts.files[0].name;
	mkdirSync(partFolder, { recursive: true });
	writeFileSync(
		join(partFolder, `${partName}.js`),
		`window.CTales.parts.register("${partName}",${JSON.stringify(buildSearchPayload())});\n`,
	);
	const optionalWords = [...shownWithTheData];
	if (!areas.some((area) => area.form === AREA_FORM_EMPTY))
		optionalWords.push("area.noCards");
	if (!areas.some((area) => area.form === AREA_FORM_BRIEF))
		optionalWords.push("area.briefCards");
	if (
		!areas.some((area) =>
			area.services.some((card) => card.notes.some((note) => note.ends)),
		)
	)
		optionalWords.push("service.ends");
	checkShownWords(readOwnWords(), usedWordKeys, {
		warn: writeBuildProblem,
		apart: [...optionalWords, ...systemWords],
	});
	// Remove output paths absent from the current page set.
	let removed = 0;
	for (const old of listBuiltPages(siteFolder))
		if (!written.has(old)) {
			unlinkSync(join(OUTPUT_FOLDER, old));
			removed++;
		}

	const cards = areas.reduce((sum, area) => sum + area.services.length, 0);
	const omittedGroupSummary = emptyGroups.length
		? `, ${emptyGroups.length} groups without a card left out (${emptyGroups.join(", ")})`
		: "";
	process.stdout.write(
		`cloudsoup: ${written.size} pages written (the site's address, ${areas.length} areas, ${cards} cards), ${removed} pages of an earlier build removed${omittedGroupSummary}, ${(bytes / 1024).toFixed(1)} KB, ${readBuildProblemCount()} problems\n`,
	);
	writeLeftOutReport("cloudsoup");
	return Number(readBuildProblemCount() > 0);
}
