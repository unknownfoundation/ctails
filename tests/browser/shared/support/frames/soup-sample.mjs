// Pick Cloud Soup's frame pages from the same validated areas and cards as its build.

import {
	AREA_FORM_BRIEF,
	AREA_FORM_EMPTY,
	AREA_FORM_FULL,
} from "../../../../../src/cloudsoup/engine/area-services.mjs";
import {
	buildAreaPagePath as areaPage,
	buildCardPagePath as cardPage,
	homePage,
} from "../../../../../src/cloudsoup/build/paths.mjs";
import { buildDomId } from "../../../../../src/shared/addresses/addresses.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../src/shared/build/html.mjs";
import { FOLDED_LEVEL } from "../../../../support/cloudsoup/section-levels.mjs";

const checkNoteCardPartNotesRetirementsHas = ({ card, retirements, page }) => {
	for (const note of card.partNotes) {
		if (!retirements.has(note.status.value))
			retirements.set(note.status.value, page);
	}
};

// Measure strings and lists by length. Keep the first
// maximum in source order, so a tie cannot displace an equally large case already seen.
const largest = (rows, measure, reason) => {
	let winner,
		size = 0;
	for (const row of rows) {
		const value = measure(row);
		if (value > size) {
			winner = row;
			size = value;
		}
	}
	if (!winner) throw new Error(`Cloud Soup frame sample: no ${reason}`);
	return { winner, size };
};

const hasThirdLevel = (section) => {
	return (
		section.lines?.some((line) => line.level === FOLDED_LEVEL) ||
		section.items?.some(hasThirdLevel) ||
		section.options?.some(hasThirdLevel)
	);
};

const countParts = (card) => {
	return card.panels.parts.reduce(
		(count, section) =>
			count +
			section.items.reduce((total, item) => total + 1 + item.options.length, 0),
		0,
	);
};

const isFullCard = (html) => {
	const article = [...listMarkupNodes(parseHtml(html))].find(
		(node) =>
			node.name === "article" &&
			node.attributes.class?.split(" ").includes("soup-service"),
	);
	if (!article)
		throw Error("Cloud Soup frame sample: page has no service card");
	return !article.attributes.class.split(" ").includes("brief");
};

const addRegisteredLandings = ({ cards, registry, add }) => {
	const cardsByPage = new Map(cards.map((row) => [row.page, row]));
	const landings = new Map();
	for (const { page, state } of registry.states) {
		if (state.startsWith("?q=") && !landings.has("search"))
			landings.set("search", { page, state });
		if (state.startsWith("#ov-") && !landings.has("group"))
			landings.set("group", { page, state });
		if (!state.startsWith("#")) continue;
		const row = cardsByPage.get(page);
		const section = row?.sections.find(
			(targetSection) =>
				`#${buildDomId(row.card.id, targetSection.id)}` === state,
		);
		if (section && !landings.has(section.form))
			landings.set(section.form, { page, state });
	}
	for (const [form, { page, state }] of landings)
		add(page, `Registered ${form} state (${state})`);
};

export const pickSample = (areas, registry, readPage) => {
	const reasons = new Map();
	const add = (page, reason) => {
		if (!(page && Object.hasOwn(registry.pages, page))) {
			throw new Error(
				`Cloud Soup frame sample: no registered page for ${reason}${page ? ` (${page})` : ""}`,
			);
		}
		if (!reasons.has(page)) reasons.set(page, []);
		reasons.get(page).push(reason);
	};

	add(homePage, "Home");
	for (const form of [AREA_FORM_FULL, AREA_FORM_BRIEF, AREA_FORM_EMPTY]) {
		const area = areas.find((selectedArea) => selectedArea.form === form);
		if (area || form === AREA_FORM_FULL)
			add(area && areaPage(area.id), `${form} area`);
	}
	const cards = areas.flatMap((area) =>
		area.services.map((card) => ({
			page: cardPage(area.id, card.id),
			card,
			sections: Object.values(card.panels).flat(),
		})),
	);
	const forms = new Map(
		cards.map(({ page }) => [page, isFullCard(readPage(page))]),
	);
	add(cards.find(({ page }) => forms.get(page))?.page, "Full card");
	add(cards.find(({ page }) => !forms.get(page))?.page, "Brief card");
	const withTables = cards.filter(({ sections }) =>
		sections.some((section) => section.table),
	);
	const comparison =
		withTables.find(
			({ sections }) => sections.filter((section) => section.table).length > 1,
		) ?? withTables[0];
	add(comparison?.page, "Card with comparison tables");
	add(
		cards.find(({ sections }) => sections.some(hasThirdLevel))?.page,
		"Card with a third-level section",
	);
	const renamed = cards.find(({ card }) => card.formerNames.length);
	if (renamed) add(renamed.page, "Renamed service");

	// One card per status covers the notices of retiring parts on live services.
	const retirements = new Map();
	for (const { page, card } of cards) {
		checkNoteCardPartNotesRetirementsHas({ card, retirements, page });
	}
	if (!retirements.size)
		throw new Error("Cloud Soup frame sample: no retiring part notice");
	for (const [status, page] of retirements)
		add(page, `Retiring part notice (${status})`);

	const name = largest(
		cards,
		({ card }) => card.name.text.length,
		"service name",
	);
	add(name.winner.page, `Longest service name (${name.size} characters)`);
	const groupTables = areas.flatMap((area) =>
		area.groups
			.filter((group) => group.table)
			.map(({ table }) => ({
				page: cardPage(area.id, table.rows[0].type),
				table,
			})),
	);
	if (groupTables.length)
		add(groupTables[0].page, "Card with a group comparison");
	const tables = [
		...groupTables,
		...cards.flatMap(({ page, sections }) =>
			sections.map((section) => ({ page, table: section.table })),
		),
	];
	const width = largest(
		tables,
		(row) => row.table?.columns.length ?? 0,
		"comparison table",
	);
	add(width.winner.page, `Widest table (${width.size} data columns)`);
	const parts = largest(
		cards,
		({ card }) => countParts(card),
		"card with parts",
	);
	add(
		parts.winner.page,
		`Most parts on a card (${parts.size}, including options)`,
	);
	const groups = largest(
		cards,
		({ card }) => card.panels.parts.length,
		"Parts panel",
	);
	add(groups.winner.page, `Longest Parts panel (${groups.size} sections)`);

	// One registered landing per section form keeps these special views in the run even
	// when an ordinary card wins the data picks. More anchors of one form add no pages.
	addRegisteredLandings({ cards, registry, add });
	return Array.from(reasons, ([page, pageReasons]) => ({
		page,
		reasons: pageReasons,
	}));
};
