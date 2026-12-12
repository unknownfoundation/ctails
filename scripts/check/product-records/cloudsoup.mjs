// Index the reference cards for the family and reconcile their local records.
import { buildAddress } from "../../../src/shared/lib/addresses.mjs";
import {
	buildCardPagePath,
	SUNSET_PAGE,
} from "../../../src/cloudsoup/pages/paths.mjs";
import { visitRecords } from "./relations.mjs";

const PRODUCT = "cloudsoup";
export const serviceRef = (area, id) =>
	`cloudsoup/areas/${area}.json#services[id=${id}]`;
export const termRef = (area, id) =>
	`cloudsoup/areas/${area}.json#terms[id=${id}]`;

function addTableFacts(table, entryOf) {
	for (const row of table.rows) {
		const entry = entryOf(row.type);
		if (!entry) continue;
		for (const [i, cell] of row.cells.entries()) {
			const column = table.columns[i];
			if (column && cell) {
				const pointer = row.type + ":" + column.attribute;
				if (!entry.facts.has(pointer))
					entry.facts.set(pointer, {
						value: cell.text,
						quotes: [cell.quote, ...cell.quote.additionalQuotes],
					});
			}
		}
	}
}

function quoteOf(record) {
	return (
		typeof record.id === "string" &&
		typeof record.href === "string" &&
		typeof record.text === "string" &&
		typeof record.ref === "string" &&
		/\.(?:quotes|term_quotes)\[id=|#term_quotes\[id=/.test(record.ref)
	);
}

export function soupCatalogue(reader) {
	const index = reader.record(PRODUCT, "index.json");
	const areaIds = [...new Set(index?.areas ?? [])];
	const areas = new Map();
	const cards = new Map(),
		services = new Map(),
		terms = new Map();
	for (const id of areaIds) {
		const area = reader.record(PRODUCT, "areas/" + id + ".json");
		if (area) {
			areas.set(id, area);
			for (const term of area.terms) terms.set(id + "/" + term.id, term);
		}
		const file = "cards/" + id + ".json";
		const { expect } = reader.judge(PRODUCT, file);
		for (const [position, card] of reader.rows(PRODUCT, file).entries()) {
			const quotes = new Map(),
				lines = new Map(),
				facts = new Map(),
				parts = new Map();
			const partSubjects = new Map();
			visitRecords(
				card,
				(row, path) => {
					if (Array.isArray(row.options)) {
						expect(
							!parts.has(row.id),
							path + ".id",
							"duplicate part " + JSON.stringify(row.id),
						);
						if (!parts.has(row.id)) parts.set(row.id, row);
						for (const line of row.lines) partSubjects.set(line, row.id);
					}
					if (
						quoteOf(row) &&
						row.ref.startsWith(serviceRef(id, card.id) + ".quotes[")
					)
						quotes.set(row.id, row);
					if (row.claim?.ref && row.id)
						lines.set(row.id, {
							...row,
							subject: partSubjects.get(row) ?? card.id,
						});
					if (Array.isArray(row.facts))
						for (const fact of row.facts) facts.set(fact, row);
				},
				"$[" + position + "]",
			);
			const entry = { area: id, card, position, quotes, lines, facts, parts };
			cards.set(id + "/" + card.id, entry);
			services.set(card.id, entry);
			for (const group of card.panels.parts) {
				if (group.table) addTableFacts(group.table, () => entry);
			}
		}
		for (const group of area?.groups ?? []) {
			if (group.table)
				addTableFacts(group.table, (service) => cards.get(id + "/" + service));
		}
	}
	const pages = index ? reader.registeredPages(PRODUCT) : undefined;
	return {
		index,
		areaIds,
		areas,
		cards,
		services,
		terms,
		pages,
		card: (area, id) => cards.get(area + "/" + id),
	};
}

function checkTable(table, owner, members, { expect, equal, index }, path) {
	if (table === null) return;
	index(
		table.columns,
		(column) => column.attribute,
		path + ".columns",
		"attribute",
	);
	index(table.rows, (row) => row.type, path + ".rows", "type");
	for (const [i, row] of table.rows.entries()) {
		const at = path + ".rows[" + i + "]";
		expect(
			members.has(row.type),
			at + ".type",
			row.type + " is outside the table’s records",
		);
		equal(
			row.cells.length,
			table.columns.length,
			at + ".cells",
			"comparison cell count differs from the column count",
		);
		const member = members.get(row.type);
		if (!member) continue;
		for (const [j, cell] of row.cells.entries()) {
			if (!cell) continue;
			const here = at + ".cells[" + j + "]";
			const refs = [
				`${owner}.comparison.rows[type=${row.type}].cells[${j}].text`,
				`${owner}.comparison.rows[subject=${row.type}].cells[${j}].text`,
			];
			expect(
				refs.includes(cell.text.ref),
				here + ".text.ref",
				"must name its own comparison cell " + refs[0],
			);
			for (const quote of [
				cell.quote,
				...(cell.quote.additionalQuotes ?? []),
			]) {
				equal(
					quote.ref,
					`${member}.quotes[id=${quote.id}].text`,
					here + ".quote.ref",
					"comparison quote must belong to the owning card",
				);
			}
		}
	}
}

function checkArea(reader, soup, areaId, area) {
	const file = "areas/" + areaId + ".json";
	const judge = reader.judge(PRODUCT, file);
	const { expect: _expect, equal, index } = judge;
	const ref = PRODUCT + "/" + file + "#";
	equal(area.id, areaId, "$.id", "area must match its indexed filename");
	index(area.groups, (row) => row.id, "$.groups");
	index(area.terms, (row) => row.id, "$.terms");
	const cards = [...soup.cards.values()].filter(
		(entry) => entry.area === areaId,
	);
	if (reader.record(PRODUCT, "cards/" + areaId + ".json")) {
		equal(
			area.form === "empty",
			cards.length === 0,
			"$.form",
			"empty form must agree with the number of cards",
		);
	}
	for (const [i, group] of area.groups.entries()) {
		const path = "$.groups[" + i + "]";
		const owner = ref + "groups[id=" + group.id + "]";
		equal(
			group.name.ref,
			owner + ".name",
			path + ".name.ref",
			"group name must name its own field",
		);
		const members = new Map(
			cards
				.filter((entry) => entry.card.group === group.id)
				.map((entry) => [entry.card.id, serviceRef(areaId, entry.card.id)]),
		);
		checkTable(group.table, owner, members, judge, path + ".table");
	}
	for (const [i, term] of area.terms.entries()) {
		const path = "$.terms[" + i + "]";
		const quotes = index(term.quotes, (row) => row.id, path + ".quotes");
		if (term.quote)
			equal(
				term.quote,
				quotes.get(term.quote.id),
				path + ".quote",
				"the lead quote must be a quote of this term",
			);
		for (const field of ["name", "definition", "expansion", "matters"]) {
			if (term[field])
				equal(
					term[field].ref,
					termRef(areaId, term.id) + "." + field,
					path + "." + field + ".ref",
					"term field must point to its own record",
				);
		}
	}
}

function checkCard(reader, soup, sunset, entry) {
	const { area, card, position, quotes } = entry;
	const file = "cards/" + area + ".json";
	const judge = reader.judge(PRODUCT, file);
	const { equal, expect, icon, index } = judge;
	const path = "$[" + position + "]";
	const source = serviceRef(area, card.id);
	const groups = soup.areas.get(area)?.groups;
	if (groups)
		expect(
			groups.some((group) => group.id === card.group),
			path + ".group",
			card.group + " is no group of " + area,
		);
	if (soup.pages)
		expect(
			Object.hasOwn(soup.pages, buildCardPagePath(area, card.id)),
			path + ".id",
			"service must have its own registered page",
		);
	for (const [field, exportField] of Object.entries({
		name: "name",
		shortName: "short_name",
		checkedOn: "checked_on",
		pricingPage: "pricing_page",
	})) {
		if (card[field])
			equal(
				card[field].ref,
				source + "." + exportField,
				path + "." + field + ".ref",
				"card field must name this service",
			);
	}
	icon(card.icon, path + ".icon");
	equal(
		card.quoteCount.count,
		quotes.size,
		path + ".quoteCount.count",
		"quote count differs from the service quote IDs",
	);
	equal(
		card.pageCount.count,
		new Set([...quotes.values()].map((quote) => quote.href.split(/[?#]/)[0]))
			.size,
		path + ".pageCount.count",
		"page count differs from the service’s distinct evidence pages",
	);
	equal(
		card.quoteCount.ref,
		source + ".quote_count",
		path + ".quoteCount.ref",
		"quote count must belong to this service",
	);
	equal(
		card.pageCount.ref,
		source + ".page_count",
		path + ".pageCount.ref",
		"page count must belong to this service",
	);
	for (const field of ["notes", "partNotes"]) {
		index(card[field], (row) => row.id, path + "." + field);
		for (const [i, note] of card[field].entries()) {
			const at = path + "." + field + "[" + i + "]";
			const record = sunset.retirements.get(note.id)?.record;
			if (sunset.hasRegister) {
				expect(
					(record?.card?.area === area && record.card.service === card.id) ||
						record?.service === card.id,
					at + ".id",
					"retirement must name this service",
				);
			}
			const hasDestination = sunset.landingRegistered ?? note.entry !== null;
			const href = hasDestination
				? buildAddress({
						page: SUNSET_PAGE,
						from: buildCardPagePath(area, card.id),
						anchor: note.id,
					})
				: null;
			equal(
				note.entry,
				href,
				at + ".entry",
				"retirement link must point to its own registered Sunset entry " +
					note.id,
			);
		}
	}

	const lineIds = new Set();
	visitRecords(
		card,
		(row, at) => {
			if (quoteOf(row)) {
				equal(
					row.ref,
					`${source}.quotes[id=${row.id}].text`,
					at + ".ref",
					"quote must name its own ID and service",
				);
				const quote = quotes.get(row.id);
				if (quote) {
					equal(
						row.text,
						quote.text,
						at + ".text",
						"copies of the same quote must carry the same text",
					);
					equal(
						row.href,
						quote.href,
						at + ".href",
						"copies of the same quote must carry the same address",
					);
				}
			}
			if (!row.id || !row.claim) return;
			const line = `${source}.statements[id=${row.id}]`;
			expect(!lineIds.has(row.id), at + ".id", "duplicate statement " + row.id);
			lineIds.add(row.id);
			for (const field of ["claim", "heading", "situation", "reason"]) {
				if (row[field])
					equal(
						row[field].ref,
						line + "." + field,
						at + "." + field + ".ref",
						"must name statement " + row.id,
					);
			}
			equal(
				row.quote,
				row.quotes[0] ?? null,
				at + ".quote",
				"lead quote must be the first quote of this statement",
			);
			const target = row.target;
			if (!target) return;
			const destination = target.service
				? soup.card(target.area, target.service)
				: entry;
			const name = target.part
				? destination?.parts.get(target.part)?.name
				: destination?.card.shortName;
			equal(
				target.name,
				name,
				at + ".target.name",
				"must name the related service or part in its owning card",
			);
		},
		path,
	);
	for (const [i, group] of card.panels.parts.entries()) {
		if (!group.table) continue;
		const [column] = group.table.columns;
		const owner = column?.heading.ref.split(".comparison.columns[")[0];
		if (!owner) continue;
		const members = new Map(group.items.map((part) => [part.id, source]));
		checkTable(
			group.table,
			owner,
			members,
			judge,
			path + ".panels.parts[" + i + "].table",
		);
	}
}

export function checkSoup(reader, soup, sunset) {
	if (!soup.index) return;
	const serviceIds = new Set(),
		termIds = new Set();
	for (const areaId of soup.areaIds) {
		const area = soup.areas.get(areaId);
		if (area) {
			checkArea(reader, soup, areaId, area);
			const { expect } = reader.judge(PRODUCT, "areas/" + areaId + ".json");
			for (const [i, row] of area.terms.entries()) {
				expect(
					!termIds.has(row.id),
					"$.terms[" + i + "].id",
					"duplicate family identity " + row.id,
				);
				termIds.add(row.id);
			}
		}
		const file = "cards/" + areaId + ".json";
		const { expect } = reader.judge(PRODUCT, file);
		for (const [i, card] of reader.rows(PRODUCT, file).entries()) {
			expect(
				!serviceIds.has(card.id),
				"$[" + i + "].id",
				"duplicate service ID " + card.id,
			);
			serviceIds.add(card.id);
			checkCard(reader, soup, sunset, {
				...soup.card(areaId, card.id),
				card,
				position: i,
			});
		}
	}
	if (soup.pages) {
		const { expect } = reader.judge(PRODUCT, "index.json");
		for (const page of Object.keys(soup.pages)) {
			const match = /^cloudsoup\/([^/]+)\/([^/]+)\/index\.html$/.exec(page);
			if (!match) continue;
			const [, area, id] = match;
			expect(
				soup.cards.has(area + "/" + id),
				"$.areas",
				"registered card " + page + " has no record",
			);
		}
	}
	checkUncovered(reader, sunset);
}

function checkUncovered(reader, sunset) {
	const file = "search/uncovered.json";
	const uncovered = reader.record(PRODUCT, file);
	if (!uncovered) return;
	const { expect, equal, index } = reader.judge(PRODUCT, file);
	const rows = index(uncovered);
	if (sunset.hasRegister) {
		const expected = [...sunset.retirements.values()].filter(
			({ record }) => record.scope === "service" && record.card === null,
		);
		equal(
			[...rows.keys()].sort(),
			expected.map((row) => row.id).sort(),
			"$",
			"uncovered services must match Sunset’s whole-service entries without cards",
		);
	}
	for (const [i, row] of uncovered.entries()) {
		const path = "$[" + i + "]";
		const record = sunset.retirements.get(row.id)?.record;
		for (const field of ["name", "replacement", "summary"]) {
			equal(
				row.refs[field],
				`cloudsunset/register.json#retirements[id=${row.id}].${field}`,
				path + ".refs." + field,
				"must name its own Sunset entry",
			);
		}
		if (!record) continue;
		expect(
			record.scope === "service" && record.card === null,
			path + ".id",
			"must name a whole-service entry without a Soup card",
		);
		for (const field of Object.keys(row).filter((key) => key !== "refs"))
			equal(
				row[field],
				record[field],
				path + "." + field,
				"must match its Sunset record",
			);
	}
}
