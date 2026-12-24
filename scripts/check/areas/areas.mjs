// Use Soup’s area order to reconcile Forest’s setup with its deck. Balloon’s catalogue area IDs and names agree with Soup.
// Products: held
// Usage: [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import {
	CHECK_POLICIES,
	readCheckPolicy,
} from "../check-policies/read-check-policy.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join } from "node:path";
import {
	resolveCollapsedText,
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";

const ALL = "all";

const readReferenceAreas = (reference, readJson, findings) => {
	const soupAreas = (
		readJson(REPOSITORY_LAYOUT.dataFolder, reference, COMMAND_PATHS.indexFile)
			?.areas ?? []
	).map((id) => {
		const area = readJson(
			REPOSITORY_LAYOUT.dataFolder,
			reference,
			"areas",
			id + ".json",
		);
		const cards = readJson(
			REPOSITORY_LAYOUT.dataFolder,
			reference,
			"cards",
			id + ".json",
		);

		if (!(area?.name?.text && Array.isArray(cards)))
			findings.push(reference + ": missing area name or card list for " + id);

		return { id, name: area?.name?.text, service_count: cards?.length };
	});
	return soupAreas;
};

const readQuizAreas = (
	quizProduct,
	readJson,
	{ soupAreaNamesById, findings },
) => {
	// A quiz area without an offered quiz remains part of the reconciliation.
	const ids =
		readJson(
			REPOSITORY_LAYOUT.dataFolder,
			quizProduct,
			COMMAND_PATHS.catalogueFile,
		)?.areas ?? [];
	const quizzes = ids.map((id) => {
		const area = readJson(
			REPOSITORY_LAYOUT.dataFolder,
			quizProduct,
			"areas",
			id + ".json",
		);

		if (area?.id !== id)
			findings.push(
				quizProduct + ": missing or mismatched area record for " + id,
			);

		return { id, name: area?.name };
	});
	for (const quiz of quizzes) {
		if (!soupAreaNamesById.has(quiz.id))
			findings.push(
				`${quizProduct}: the quiz ${quiz.id} names no area of Cloud Soup`,
			);
		else if (quiz.name !== soupAreaNamesById.get(quiz.id))
			findings.push(
				`${quizProduct}: the quiz ${quiz.id} is named "${quiz.name}"; Cloud Soup names it "${soupAreaNamesById.get(quiz.id)}"`,
			);
	}
	return quizzes;
};

const readAreaToggles = (
	page,
	{ deck, counts, soupAreaNamesById, expectedAreaIds },
	findings,
) => {
	const toggles = [];
	if (page !== undefined) {
		for (const node of listMarkupNodes(parseHtml(page))) {
			const id = node.attributes?.["data-area"];
			if (node.name !== "button" || id === undefined || id === ALL) continue;
			toggles.push(id);
			const name = resolveCollapsedText(readTextContent(node));
			if (name !== soupAreaNamesById.get(id))
				findings.push(
					`${deck}: ${id} toggle reads "${name}", expected "${soupAreaNamesById.get(id)}"`,
				);
			if (
				node.attributes["data-cards"] !== String(counts.get(id)) ||
				node.attributes["data-answered"] !== "0"
			) {
				findings.push(
					`${deck}: ${id} toggle should count ${counts.get(id)} cards and 0 answered`,
				);
			}
		}
		if (toggles.join() !== expectedAreaIds.join())
			findings.push(
				`${deck}: page toggles ${toggles.join(", ")}, expected ${expectedAreaIds.join(", ")}`,
			);
	}
	return toggles;
};

export const runAreas = (context, roles) => {
	const { hasPath, root, readFileText, buildCheckReport } = context;
	const { reference, quiz: quizProduct, deck } = roles;
	const readJson = (...pathParts) =>
		hasPath(join(root, ...pathParts))
			? JSON.parse(readFileText(join(root, ...pathParts)))
			: null;
	const findings = [];
	const soupAreas = readReferenceAreas(reference, readJson, findings);
	const soupAreaNamesById = new Map(
		soupAreas.map((area) => [area.id, area.name]),
	);

	const cards =
		readJson(REPOSITORY_LAYOUT.dataFolder, deck, COMMAND_PATHS.deckCardsFile) ??
		[];
	const populatedAreas = new Set(
		soupAreas.filter((area) => area.service_count > 0).map((area) => area.id),
	);
	const counts = new Map();
	for (const { area } of cards) counts.set(area, (counts.get(area) ?? 0) + 1);
	for (const id of counts.keys()) {
		if (!soupAreaNamesById.has(id))
			findings.push(`${deck}: deck area ${id} is no area of Cloud Soup`);
		else if (!populatedAreas.has(id))
			findings.push(`${deck}: deck area ${id} holds no Soup cards`);
	}
	const expectedAreaIds = soupAreas
		.map((area) => area.id)
		.filter((id) => counts.has(id));

	const quizzes = readQuizAreas(quizProduct, readJson, {
		soupAreaNamesById,
		findings,
	});
	const pagePath = join(
		root,
		REPOSITORY_LAYOUT.distributionFolder,
		deck,
		REPOSITORY_LAYOUT.landingPage,
	);
	const page = hasPath(pagePath) ? readFileText(pagePath) : undefined;
	const toggles = readAreaToggles(
		page,
		{ deck, counts, soupAreaNamesById, expectedAreaIds },
		findings,
	);

	return buildCheckReport("areas", findings, [
		[
			soupAreas.length,
			"areas",
			`${REPOSITORY_LAYOUT.dataFolder}/${reference}/index.json holds none`,
		],
		[
			counts.size,
			"forest areas",
			`${REPOSITORY_LAYOUT.dataFolder}/${deck}/deck/cards.json holds no cards`,
		],
		[
			quizzes.length,
			"quizzes",
			`${REPOSITORY_LAYOUT.dataFolder}/${quizProduct}/catalogue.json holds no area`,
		],
		[toggles.length, "toggles", "the built page of Cloud Forest holds none"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	const { areaRoles } = readCheckPolicy(
		join(context.root, CHECK_POLICIES.folder, CHECK_POLICIES.scopes.areas),
	);
	process.exitCode = writeOutputReport(runAreas(context, areaRoles));
}
