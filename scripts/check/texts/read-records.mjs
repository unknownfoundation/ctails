// Resolve the marks a product writes from its own page records.
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { requireValidRecord } from "../../../src/shared/build/schema.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { resolveFieldPath } from "../../shared/records/record-references.mjs";
import { buildEffectiveRules } from "../../../src/cloudforest/pages/rules.mjs";
import {
	buildRuleFields as ruleFields,
	buildRuleSource as ruleSource,
} from "../../../src/cloudforest/features/rules/views/rule-fields.mjs";

const schemas = new Map();
export const readRecord = (
	product,
	file,
	{
		kind,
		recordEvidence: {
			root,
			evidence,
			sources = buildSourceFileReader(root),
			schemaCache = schemas,
		},
	},
) => {
	const { layout, schemaFolder, schemaSuffix } = evidence;
	const schemaName =
		kind ?? (evidence.products[product]?.scopedSchema ? file : basename(file));
	const folder = join(root, layout.dataFolder, product);
	const schema = join(folder, schemaFolder, schemaName + schemaSuffix);
	if (!schemaCache.has(schema))
		schemaCache.set(schema, JSON.parse(sources.readFile(schema, "utf8")));

	const path = join(folder, file + ".json");
	const value = JSON.parse(sources.readFile(path, "utf8"));
	const findings = requireValidRecord(schemaCache.get(schema), value, {
		root: path,
	});

	if (findings.length) throw new Error(findings.join("\n"));

	return value;
};
const selectChoice = (value) =>
	value.replaceAll("%", "%25").replaceAll("]", "%5D");

const readSoupTexts = (set, record, { product }) => {
	const index = record(product, "index");
	const readMarkedReferences = (value) => {
		if (!value || typeof value !== "object") return;
		if (value.ref) {
			for (const key of ["text", "day", "count", "value"])
				if (Object.hasOwn(value, key)) set(value.ref, value[key]);
		}
		if (typeof value.condition === "string") {
			const reference = value.text?.ref ?? value.value?.ref;
			if (!reference?.endsWith(".text"))
				throw new Error("Cloud Soup condition has no referenced value");
			set(reference.slice(0, -"text".length) + "condition", value.condition);
		}
		for (const child of Object.values(value)) readMarkedReferences(child);
	};

	readMarkedReferences(index.site);
	readMarkedReferences(index.assets);
	for (const id of index.areas) {
		const area = record(product, "areas/" + id, "area");
		readMarkedReferences(area);
		set(
			product + "/index.json#areas[id=" + selectChoice(id) + "].name",
			area.name.text,
		);
		for (const card of record(product, "cards/" + id, "cards")) {
			readMarkedReferences(card);
			set(card.name.ref.slice(0, -".name".length), {
				unfold: card.unfold,
				expansion_words: card.unfold?.words.map(({ word, letter }) => ({
					word,
					letters: letter ?? "",
				})),
			});
		}
	}
	for (const entry of record(product, "search/uncovered")) {
		for (const [key, reference] of Object.entries(entry.refs))
			set(reference, entry[key]);
	}
};

const readBundledAssets = (set, product, assets) => {
	for (const asset of assets)
		for (const [key, value] of Object.entries(asset)) {
			set(
				product +
					"/index.json#bundled_assets[id=" +
					selectChoice(asset.id) +
					"]." +
					key,
				value,
			);
		}
};

const readBalloonTexts = (set, record, { product }) => {
	const catalogue = record(product, "catalogue");

	readBundledAssets(set, product, record(product, "about").assets);
	for (const group of catalogue.groups ?? []) set(group.field, group.name);
	for (const label of catalogue.labels) set(label.field, label);
	for (const id of catalogue.areas) {
		const area = record(product, "areas/" + id, "area");
		set(area.field, area.name);
		for (const question of area.questions) set(question.field, question);
	}
	for (const service of record(product, "cards/services", "cards")) {
		set(service.field, service.name);
		if (service.reportField) set(service.reportField, service.reportName);
	}
};

const readForestTexts = (set, record, { product, root, evidence, sources }) => {
	readBundledAssets(set, product, record(product, "about/credits").assets);

	const exported = record(product, "rules/book");
	const { rulesFolder, siteConfig } = evidence.forestRules;
	const book = buildEffectiveRules(exported, {
		rulesFolder: join(root, rulesFolder),
		sharedConfig: readSourceRecord(
			sources.readFile(
				resolveSourceRecordPath(join(root, siteConfig), sources.exists),
				"utf8",
			),
		),
		sources,
	});

	set(ruleSource("").setting, ruleFields(book));
	set(product + "/rules.json#", exported);

	const nameSources = [];

	for (const { name, sourceIndex } of record(product, "setup/names"))
		nameSources[sourceIndex] = name;
	set(product + "/names.json#names", nameSources);
	set(product + "/asks.json#asks", record(product, "setup/asks"));

	const cards = record(product, "deck/cards");

	set(product + "/deck.json#card_count", cards.length);

	const areasByCard = new Map(cards.map((card) => [card.id, card.area]));

	for (const area of record(product, "deck/areas"))
		set(
			evidence.referenceProduct +
				"/index.json#areas[id=" +
				selectChoice(area.id) +
				"].name",
			area.name,
		);
	for (const page of record(product, "deck/pages")) {
		set(product + "/deck.json#cards[id=" + selectChoice(page.id) + "]", page);
		const service =
			evidence.referenceProduct +
			"/areas/" +
			areasByCard.get(page.id) +
			".json#services[id=" +
			selectChoice(page.service.id) +
			"]";
		set(service + ".name", page.service.name);
		set(service + ".short_name", page.service.short_name);
		if (page.quote)
			set(
				service + ".quotes[id=" + selectChoice(page.quote.id) + "].text",
				page.quote.text,
			);
	}
};

const readSunsetTexts = (set, record, { product }) => {
	const siteRecord = record(product, "about/site");

	set(siteRecord.ref, siteRecord);
	readBundledAssets(set, product, siteRecord.assets);

	const index = record(product, "register/index");

	set(index.checkedField, index.checkedOn);
	set(
		product + "/register.json#schedules",
		record(product, "register/schedules"),
	);
	for (const kind of ["entries", "renames", "versions"]) {
		for (const entry of record(product, "register/" + kind)) {
			set(entry.ref, entry.record);
			if (entry.oldNameNowNames)
				set(entry.oldNameNowNames.field, entry.oldNameNowNames.name);
			if (entry.note?.source.field)
				set(entry.note.source.field, entry.note.text);
		}
	}
};

const recordsByKind = {
	reference: readSoupTexts,
	quiz: readBalloonTexts,
	deck: readForestTexts,
	register: readSunsetTexts,
};

export const buildRecordReaderFromEvidence = (
	product,
	{
		root,
		evidence,
		sources = buildSourceFileReader(root),
		schemaCache = schemas,
		readManifest = readFileSync,
	},
) => {
	const writeRecord = (recordProduct, file, kind) =>
		readRecord(recordProduct, file, {
			kind,
			recordEvidence: { root, evidence, sources, schemaCache },
		});
	let fields, manifest;

	return (reference) => {
		if (reference === "package.json#version") {
			manifest ??= JSON.parse(
				readManifest(join(root, evidence.layout.packageManifest), "utf8"),
			);

			return resolveFieldPath(manifest, "version");
		}
		if (!fields) {
			fields = new Map();
			recordsByKind[evidence.recordKinds[product]?.kind]?.(
				(fieldName, value) => {
					if (typeof fieldName !== "string")
						throw new Error(product + ": missing reference in page record");
					if (fields.has(fieldName) && fields.get(fieldName) !== value)
						throw new Error(product + ": conflicting records for " + fieldName);
					fields.set(fieldName, value);
				},
				writeRecord,
				{ product, root, evidence, sources },
			);
		}

		let key = reference;

		while (!fields.has(key)) {
			const end = Math.max(key.lastIndexOf("."), key.lastIndexOf("["));
			const hash = key.indexOf("#");
			if (hash < 0 || key.length === hash + 1)
				return { found: false, why: "no page record for " + reference };
			key = key.slice(0, Math.max(end, hash + 1));
		}

		return resolveFieldPath(fields.get(key), reference.slice(key.length));
	};
};

export const buildRecordReader = (product, root, evidence) =>
	buildRecordReaderFromEvidence(product, { root, evidence });
