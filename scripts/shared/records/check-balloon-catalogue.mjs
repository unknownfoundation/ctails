// Reconcile the question membership the browser reads with the converted areas, in their published order.
import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { readLeftOutReport } from "../../../src/shared/build/left-out-report.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";

const readPageText = (page) => readFileSync(page, "utf8");

// The identities the build's report names for a site: each record it left out of any file.
const listLeftOutIds = (site) =>
	new Set(
		Object.values(site?.files ?? {})
			.flat()
			.map(({ id }) => id),
	);

const readInlineCatalogue = (markup) => {
	const scripts = [...listMarkupNodes(parseHtml(markup))].filter(
		(node) => node.name === "script" && node.attributes.id === "catalogue",
	);

	if (scripts.length !== 1) throw new Error("expected one inline catalogue");

	return JSON.parse(scripts[0].children.map((node) => node.text).join(""));
};

const parseAreaQuestionIds = (areaIds) => {
	if (typeof areaIds !== "string")
		throw new Error("expected base64 question IDs");

	const areas = JSON.parse(
		gunzipSync(Buffer.from(atob(areaIds), "latin1")).toString("utf8"),
	);

	if (!areas || typeof areas !== "object" || Array.isArray(areas))
		throw new Error("expected an area map");

	return areas;
};

const checkQuestionIds = (area, ids, expectedQuestions) => {
	if (!Array.isArray(ids) || ids.length !== expectedQuestions.length)
		throw new Error(`${area}: question count differs`);
	for (const [position, question] of expectedQuestions.entries()) {
		if (typeof ids[position] !== "string" || ids[position] !== question.id) {
			throw new Error(
				`${area}: question ${position + 1} is ${JSON.stringify(ids[position])}, expected ${JSON.stringify(question.id)}`,
			);
		}
	}
};

const checkCatalogueQuestions = (
	areas,
	expectedAreas,
	readExpectedQuestions,
) => {
	const entries = Object.entries(areas);

	if (entries.length !== expectedAreas.length)
		throw new Error("area count differs from the converted catalogue");

	let questions = 0;

	for (const [index, area] of expectedAreas.entries()) {
		const [id, ids] = entries[index];
		if (id !== area)
			throw new Error(`area ${index + 1} is ${id}, expected ${area}`);
		checkQuestionIds(area, ids, readExpectedQuestions(area));
		questions += ids.length;
	}

	return { areas: entries.length, questions };
};

const checkOfferedRows = (rows, areas, catalogue) => {
	const offeredQuizIds = catalogue.quizzes
		.filter(
			({ id }) =>
				id !== "all" && areas[id].length >= catalogue.smallestOfferedQuiz,
		)
		.map(({ id }) => id);

	if (offeredQuizIds.length > 1) offeredQuizIds.unshift("all");
	if (JSON.stringify(rows) !== JSON.stringify(offeredQuizIds))
		throw new Error("public rows differ from qualifying areas");
};

export const checkBalloonCatalogue = (
	root,
	siteSourceFolder,
	{
		page,
		settings,
		readPage = readPageText,
		readSources = buildSourceFileReader,
		readReport = readLeftOutReport,
	},
) => {
	const sources = readSources(root);
	const product = basename(siteSourceFolder);
	const read = (file) => {
		const path = join(
			root,
			resolveProductRecordPath(product, file, {
				exists: (name) => sources.exists(join(root, name)),
			}),
		);
		return readProductRecordValue(sources.read(path, "utf8"), path);
	};

	try {
		const { areaIds, rows } = readInlineCatalogue(readPage(page));
		const areas = parseAreaQuestionIds(areaIds);
		// A quiz or a question the build left out is not in the page, and is not expected there.
		const leftOut = listLeftOutIds(readReport(root).cloudballoon);
		const catalogue = read(settings.catalogueFile);
		catalogue.quizzes = catalogue.quizzes.filter(({ id }) => !leftOut.has(id));
		const counts = checkCatalogueQuestions(areas, catalogue.areas, (area) =>
			read(join(settings.areaFolder, `${area}.json`)).questions.filter(
				(question) => !leftOut.has(question.id),
			),
		);

		checkOfferedRows(rows, areas, catalogue);
		if (!counts.areas) throw new Error("the inline catalogue names no area");
		if (!counts.questions)
			throw new Error("the inline catalogue names no question");

		return counts;
	} catch (error) {
		throw new Error(`${page}: inline catalogue: ${error.message}`, {
			cause: error,
		});
	}
};
