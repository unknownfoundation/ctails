// The reference owns service and statement identities used by the other products.
import { buildAddress } from "../../../src/shared/addresses/addresses.mjs";
import {
	buildCardPagePath,
	SUNSET_PAGE,
} from "../../../src/cloudsoup/pages/paths.mjs";
import { readRecordBranches } from "./check-record-relations.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const QUOTE_RECORD_REFERENCE =
	/\.(?:quotes|term_quotes)\[id=|#term_quotes\[id=/;
const QUERY_OR_FRAGMENT = /[?#]/;

export const resolveServiceFieldReference = (product, area, id) =>
	`${product}/areas/${area}.json#services[id=${id}]`;
export const resolveTermFieldReference = (product, area, id) =>
	`${product}/areas/${area}.json#terms[id=${id}]`;

const writeTableFacts = (table, entryOf) => {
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
};

const readQuotedText = (record) => {
	return (
		typeof record.id === "string" &&
		typeof record.href === "string" &&
		typeof record.text === "string" &&
		typeof record.ref === "string" &&
		QUOTE_RECORD_REFERENCE.test(record.ref)
	);
};

const writePartSubjects = (row, path, { parts, partSubjects, expect }) => {
	if (Array.isArray(row.options)) {
		expect(
			!parts.has(row.id),
			path + ".id",
			"duplicate part " + JSON.stringify(row.id),
		);
		if (!parts.has(row.id)) parts.set(row.id, row);
		for (const line of row.lines) partSubjects.set(line, row.id);
	}
};

const readCardEntry = (card, position, { id, expect, product }) => {
	const quotes = new Map(),
		lines = new Map(),
		facts = new Map(),
		parts = new Map();
	const partSubjects = new Map();

	readRecordBranches(
		card,
		(row, path) => {
			writePartSubjects(row, path, { parts, partSubjects, expect });
			if (
				readQuotedText(row) &&
				row.ref.startsWith(
					resolveServiceFieldReference(product, id, card.id) + ".quotes[",
				)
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

	return {
		area: id,
		card,
		position,
		quotes,
		lines,
		facts,
		parts,
	};
};

const writeCatalogueArea = (id, reader, { areas, terms, cards, services }) => {
	const area = reader.record(
		reader.settings.roles.reference,
		"areas/" + id + ".json",
	);

	if (area) {
		areas.set(id, area);
		for (const term of area.terms) terms.set(id + "/" + term.id, term);
	}

	const file = "cards/" + id + ".json";
	const { expect } = reader.judge(reader.settings.roles.reference, file);

	for (const [position, card] of reader
		.rows(reader.settings.roles.reference, file)
		.entries()) {
		const entry = readCardEntry(card, position, {
			id,
			expect,
			product: reader.settings.roles.reference,
		});
		cards.set(id + "/" + card.id, entry);
		services.set(card.id, entry);
		for (const group of card.panels.parts) {
			if (group.table) writeTableFacts(group.table, () => entry);
		}
	}
	for (const group of area?.groups ?? []) {
		if (group.table)
			writeTableFacts(group.table, (service) => cards.get(id + "/" + service));
	}
};

export const readSoupCatalogue = (reader) => {
	const index = reader.record(
		reader.settings.roles.reference,
		reader.settings.files.soupIndex,
	);
	const areaIds = [...new Set(index?.areas ?? [])];
	const areas = new Map();
	const cards = new Map(),
		services = new Map(),
		terms = new Map();

	for (const id of areaIds) {
		writeCatalogueArea(id, reader, { areas, terms, cards, services });
	}

	const pages = index
		? reader.registeredPages(reader.settings.roles.reference)
		: undefined;

	return {
		product: reader.settings.roles.reference,
		index,
		areaIds,
		areas,
		cards,
		services,
		terms,
		pages,
		readCard: (area, id) => cards.get(area + "/" + id),
	};
};

const checkTable = (
	table,
	owner,
	{ members, judge: { expect, equal, index }, path },
) => {
	if (table === null) return;
	index(table.columns, (column) => column.attribute, {
		path: path + ".columns",
		field: "attribute",
	});
	index(table.rows, (row) => row.type, { path: path + ".rows", field: "type" });
	for (const [i, row] of table.rows.entries()) {
		const at = path + ".rows[" + i + "]";
		expect(
			members.has(row.type),
			at + ".type",
			row.type + " is outside the table’s records",
		);
		equal(row.cells.length, table.columns.length, {
			path: at + ".cells",
			meaning: "comparison cell count differs from the column count",
		});
		const member = members.get(row.type);
		if (!member) continue;
		for (const [j, cell] of row.cells.entries()) {
			if (!cell) continue;
			const here = at + ".cells[" + j + "]";
			const references = [
				`${owner}.comparison.rows[type=${row.type}].cells[${j}].text`,
				`${owner}.comparison.rows[subject=${row.type}].cells[${j}].text`,
			];
			expect(
				references.includes(cell.text.ref),
				here + ".text.ref",
				"must name its own comparison cell " + references[0],
			);
			for (const quote of [
				cell.quote,
				...(cell.quote.additionalQuotes ?? []),
			]) {
				equal(quote.ref, `${member}.quotes[id=${quote.id}].text`, {
					path: here + ".quote.ref",
					meaning: "comparison quote must belong to the owning card",
				});
			}
		}
	}
};

const checkArea = (reader, soup, { areaId, area }) => {
	const file = "areas/" + areaId + ".json";
	const judge = reader.judge(reader.settings.roles.reference, file);
	const { expect: _expect, equal, index } = judge;
	const referencePrefix = reader.settings.roles.reference + "/" + file + "#";

	equal(area.id, areaId, {
		path: "$.id",
		meaning: "area must match its indexed filename",
	});
	index(area.groups, (row) => row.id, { path: "$.groups" });
	index(area.terms, (row) => row.id, { path: "$.terms" });

	const cards = [...soup.cards.values()].filter(
		(entry) => entry.area === areaId,
	);

	if (
		reader.record(reader.settings.roles.reference, "cards/" + areaId + ".json")
	) {
		equal(area.form === "empty", cards.length === 0, {
			path: "$.form",
			meaning: "empty form must agree with the number of cards",
		});
	}
	for (const [i, group] of area.groups.entries()) {
		const path = "$.groups[" + i + "]";
		const owner = referencePrefix + "groups[id=" + group.id + "]";
		equal(group.name.ref, owner + ".name", {
			path: path + ".name.ref",
			meaning: "group name must name its own field",
		});
		const members = new Map(
			cards
				.filter((entry) => entry.card.group === group.id)
				.map((entry) => [
					entry.card.id,
					resolveServiceFieldReference(
						reader.settings.roles.reference,
						areaId,
						entry.card.id,
					),
				]),
		);
		checkTable(group.table, owner, { members, judge, path: path + ".table" });
	}
	for (const [i, term] of area.terms.entries()) {
		const path = "$.terms[" + i + "]";
		const quotes = index(term.quotes, (row) => row.id, {
			path: path + ".quotes",
		});
		if (term.quote)
			equal(term.quote, quotes.get(term.quote.id), {
				path: path + ".quote",
				meaning: "the lead quote must be a quote of this term",
			});
		for (const field of ["name", "definition", "expansion", "matters"]) {
			if (term[field])
				equal(
					term[field].ref,
					resolveTermFieldReference(
						reader.settings.roles.reference,
						areaId,
						term.id,
					) +
						"." +
						field,
					{
						path: path + "." + field + ".ref",
						meaning: "term field must point to its own record",
					},
				);
		}
	}
};

const checkCard = (reader, soup, { sunset, entry }) => {
	const { area, card, position } = entry;
	const file = "cards/" + area + ".json";
	const judge = reader.judge(reader.settings.roles.reference, file);
	const path = "$[" + position + "]";
	const source = resolveServiceFieldReference(soup.product, area, card.id);
	const record = { entry, path, source };

	checkCardFields(soup, record, judge);
	checkCardRetirementNotes(sunset, record, judge);
	checkCardStatements(soup, record, judge);
	checkCardComparisons(record, judge);
};

const checkCardFields = (
	soup,
	{ entry: { area, card, quotes }, path, source },
	{ equal, expect, icon },
) => {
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
			equal(card[field].ref, source + "." + exportField, {
				path: path + "." + field + ".ref",
				meaning: "card field must name this service",
			});
	}
	icon(card.icon, path + ".icon");
	equal(card.quoteCount.count, quotes.size, {
		path: path + ".quoteCount.count",
		meaning: "quote count differs from the service quote IDs",
	});
	equal(
		card.pageCount.count,
		new Set(
			[...quotes.values()].map(
				(quote) => quote.href.split(QUERY_OR_FRAGMENT)[0],
			),
		).size,
		{
			path: path + ".pageCount.count",
			meaning: "page count differs from the service’s distinct evidence pages",
		},
	);
	equal(card.quoteCount.ref, source + ".quote_count", {
		path: path + ".quoteCount.ref",
		meaning: "quote count must belong to this service",
	});
	equal(card.pageCount.ref, source + ".page_count", {
		path: path + ".pageCount.ref",
		meaning: "page count must belong to this service",
	});
};

const checkCardRetirementNotes = (
	sunset,
	{ entry: { area, card }, path },
	{ equal, expect, index },
) => {
	for (const field of ["notes", "partNotes"]) {
		index(card[field], (row) => row.id, { path: path + "." + field });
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
			equal(note.entry, href, {
				path: at + ".entry",
				meaning:
					"retirement link must point to its own registered Sunset entry " +
					note.id,
			});
		}
	}
};

const checkCardStatements = (
	soup,
	{ entry, path, source },
	{ equal, expect },
) => {
	const { card, quotes } = entry;
	const lineIds = new Set();

	readRecordBranches(
		card,
		(row, at) => {
			if (readQuotedText(row)) {
				equal(row.ref, `${source}.quotes[id=${row.id}].text`, {
					path: at + ".ref",
					meaning: "quote must name its own ID and service",
				});
				const quote = quotes.get(row.id);
				if (quote) {
					equal(row.text, quote.text, {
						path: at + ".text",
						meaning: "copies of the same quote must carry the same text",
					});
					equal(row.href, quote.href, {
						path: at + ".href",
						meaning: "copies of the same quote must carry the same address",
					});
				}
			}
			if (!(row.id && row.claim)) return;

			const line = `${source}.statements[id=${row.id}]`;

			expect(!lineIds.has(row.id), at + ".id", "duplicate statement " + row.id);
			lineIds.add(row.id);
			for (const field of ["claim", "heading", "situation", "reason"]) {
				if (row[field])
					equal(row[field].ref, line + "." + field, {
						path: at + "." + field + ".ref",
						meaning: "must name statement " + row.id,
					});
			}
			equal(row.quote, row.quotes[0] ?? null, {
				path: at + ".quote",
				meaning: "lead quote must be the first quote of this statement",
			});

			const target = row.target;

			if (!target) return;

			const destination = target.service
				? soup.readCard(target.area, target.service)
				: entry;
			const name = target.part
				? destination?.parts.get(target.part)?.name
				: destination?.card.shortName;

			equal(target.name, name, {
				path: at + ".target.name",
				meaning: "must name the related service or part in its owning card",
			});
		},
		path,
	);
};

const checkCardComparisons = ({ entry: { card }, path, source }, judge) => {
	for (const [i, group] of card.panels.parts.entries()) {
		if (!group.table) continue;
		const [column] = group.table.columns;
		const owner = column?.heading.ref.split(".comparison.columns[")[0];
		if (!owner) continue;
		const members = new Map(group.items.map((part) => [part.id, source]));
		checkTable(group.table, owner, {
			members,
			judge,
			path: path + ".panels.parts[" + i + "].table",
		});
	}
};

export const checkSoup = (reader, soup, sunset) => {
	if (!soup.index) return;

	const serviceIds = new Set(),
		termIds = new Set();

	for (const areaId of soup.areaIds) {
		const area = soup.areas.get(areaId);
		if (area) {
			checkArea(reader, soup, { areaId, area });
			const { expect } = reader.judge(
				reader.settings.roles.reference,
				"areas/" + areaId + ".json",
			);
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
		const { expect } = reader.judge(reader.settings.roles.reference, file);
		for (const [i, card] of reader
			.rows(reader.settings.roles.reference, file)
			.entries()) {
			expect(
				!serviceIds.has(card.id),
				"$[" + i + "].id",
				"duplicate service ID " + card.id,
			);
			serviceIds.add(card.id);
			checkCard(reader, soup, {
				sunset,
				entry: {
					...soup.readCard(areaId, card.id),
					card,
					position: i,
				},
			});
		}
	}
	if (soup.pages) {
		const { expect } = reader.judge(
			reader.settings.roles.reference,
			reader.settings.files.soupIndex,
		);
		for (const page of Object.keys(soup.pages)) {
			const match = reader.settings.serviceDeliveryPath.exec(page);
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
};

const checkUncovered = (reader, sunset) => {
	const file = reader.settings.files.uncoveredServices;
	const uncovered = reader.record(reader.settings.roles.reference, file);

	if (!uncovered) return;

	const { expect, equal, index } = reader.judge(
		reader.settings.roles.reference,
		file,
	);
	const rows = index(uncovered);

	if (sunset.hasRegister) {
		const expectedRetirements = [...sunset.retirements.values()].filter(
			({ record }) => record.scope === "service" && record.card === null,
		);
		equal(
			[...rows.keys()].sort(calculateTextOrder),
			expectedRetirements.map((row) => row.id).sort(calculateTextOrder),
			{
				path: "$",
				meaning:
					"uncovered services must match Sunset’s whole-service entries without cards",
			},
		);
	}
	for (const [i, row] of uncovered.entries()) {
		const path = "$[" + i + "]";
		const record = sunset.retirements.get(row.id)?.record;
		for (const field of ["name", "replacement", "summary"]) {
			equal(
				row.refs[field],
				`${reader.settings.roles.register}/register.json#retirements[id=${row.id}].${field}`,
				{
					path: path + ".refs." + field,
					meaning: "must name its own Sunset entry",
				},
			);
		}
		if (!record) continue;
		expect(
			record.scope === "service" && record.card === null,
			path + ".id",
			"must name a whole-service entry without a Soup card",
		);
		for (const field of Object.keys(row).filter((key) => key !== "refs"))
			equal(row[field], record[field], {
				path: path + "." + field,
				meaning: "must match its Sunset record",
			});
	}
};
