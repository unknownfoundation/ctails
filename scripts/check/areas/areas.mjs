// Use Soup’s area order to reconcile Forest’s setup with its deck.
// Products: held
// Usage: [--root=<folder>]
import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../src/shared/build/source-record.mjs";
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
	formatCollapsedText,
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";

const ALL = "all";

const readReferenceAreas = (reference, readJson, findings) => {
	const index = readJson(reference, COMMAND_PATHS.indexFile);
	const soupAreas = (index.value?.areas ?? []).map((id) => {
		const { value: area } = readJson(reference, "areas", `${id}.json`);
		const { value: cards } = readJson(reference, "cards", `${id}.json`);

		if (!(area?.name?.text && Array.isArray(cards)))
			findings.push(`${reference}: missing area name or card list for ${id}`);

		return { id, name: area?.name?.text, service_count: cards?.length };
	});
	return { soupAreas, indexPath: index.path };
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
			const name = formatCollapsedText(readTextContent(node));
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
	const { reference, deck } = roles;
	const readJson = (product, ...pathParts) => {
		const path = resolveProductRecordPath(product, pathParts.join("/"), {
			exists: (file) => hasPath(join(root, file)),
		});
		const fullPath = join(root, path);
		const value = hasPath(fullPath)
			? readProductRecordValue(readFileText(fullPath), fullPath)
			: null;
		return { path, value };
	};
	const findings = [];
	const { soupAreas, indexPath } = readReferenceAreas(
		reference,
		readJson,
		findings,
	);
	const soupAreaNamesById = new Map(
		soupAreas.map((area) => [area.id, area.name]),
	);

	const { path: deckPath, value: cards } = readJson(
		deck,
		COMMAND_PATHS.deckCardsFile,
	);
	const populatedAreas = new Set(
		soupAreas.filter((area) => area.service_count > 0).map((area) => area.id),
	);
	const counts = new Map();
	for (const { area } of cards ?? [])
		counts.set(area, (counts.get(area) ?? 0) + 1);
	for (const id of counts.keys()) {
		if (!soupAreaNamesById.has(id))
			findings.push(`${deck}: deck area ${id} is no area of Cloud Soup`);
		else if (!populatedAreas.has(id))
			findings.push(`${deck}: deck area ${id} holds no Soup cards`);
	}
	const expectedAreaIds = soupAreas
		.map((area) => area.id)
		.filter((id) => counts.has(id));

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
		[soupAreas.length, "areas", `${indexPath} holds none`],
		[counts.size, "forest areas", `${deckPath} holds no cards`],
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
