// Resolve the marks a product writes from its own page records.
import { basename, join } from "node:path";
import { validate } from "../../lib/schema.mjs";
import { ROOT, read } from "../lib.mjs";
import { openSourceFiles } from "../../repository/source-files.mjs";
import { follow } from "../refs.mjs";
import { buildEffectiveRules } from "../../../src/cloudforest/pages/rules.mjs";
import {
	buildRuleFields as ruleFields,
	buildRuleSource as ruleSource,
} from "../../../src/cloudforest/features/rules/views/rule-fields.mjs";

const schemas = new Map();
export function readRecord(
	site,
	file,
	kind = site === "cloudforest" ? file : basename(file),
	root = ROOT,
) {
	const folder = join(root, "data", site);
	const schema = join(folder, "schemas", kind + ".schema.json");
	const sources = openSourceFiles(root);
	if (!schemas.has(schema))
		schemas.set(schema, JSON.parse(sources.readFile(schema, "utf8")));
	const path = join(folder, file + ".json");
	const value = JSON.parse(sources.readFile(path, "utf8"));
	const findings = validate(schemas.get(schema), value, { root: path });
	if (findings.length) throw new Error(findings.join("\n"));
	return value;
}
const pick = (value) => value.replaceAll("%", "%25").replaceAll("]", "%5D");

function soup(set, record) {
	const index = record("cloudsoup", "index");
	function marked(value) {
		if (!value || typeof value !== "object") return;
		if (value.ref) {
			for (const key of ["text", "day", "count", "value"])
				if (Object.hasOwn(value, key)) set(value.ref, value[key]);
		}
		if (typeof value.condition === "string") {
			// A cell or figure carries the condition beside the value that names the fact.
			const ref = value.text?.ref ?? value.value?.ref;
			if (!ref?.endsWith(".text"))
				throw new Error("Cloud Soup condition has no referenced value");
			set(ref.slice(0, -"text".length) + "condition", value.condition);
		}
		for (const child of Object.values(value)) marked(child);
	}
	marked(index.site);
	marked(index.assets);
	for (const id of index.areas) {
		const area = record("cloudsoup", "areas/" + id, "area");
		marked(area);
		set("cloudsoup/index.json#areas[id=" + pick(id) + "].name", area.name.text);
		for (const card of record("cloudsoup", "cards/" + id, "cards")) {
			marked(card);
			set(card.name.ref.slice(0, -".name".length), {
				unfold: card.unfold,
				expansion_words: card.unfold?.words.map(({ word, letter }) => ({
					word,
					letters: letter ?? "",
				})),
			});
		}
	}
	for (const entry of record("cloudsoup", "search/uncovered")) {
		for (const [key, ref] of Object.entries(entry.refs)) set(ref, entry[key]);
	}
}

function bundledAssets(set, product, assets) {
	for (const asset of assets)
		for (const [key, value] of Object.entries(asset)) {
			set(
				product +
					"/index.json#bundled_assets[id=" +
					pick(asset.id) +
					"]." +
					key,
				value,
			);
		}
}

function balloon(set, record) {
	const catalogue = record("cloudballoon", "catalogue");
	bundledAssets(set, "cloudballoon", record("cloudballoon", "about").assets);
	for (const group of catalogue.groups ?? []) set(group.field, group.name);
	for (const label of catalogue.labels) set(label.field, label);
	for (const id of catalogue.areas) {
		const area = record("cloudballoon", "areas/" + id, "area");
		set(area.field, area.name);
		for (const question of area.questions) set(question.field, question);
	}
	for (const service of record("cloudballoon", "cards/services", "cards")) {
		set(service.field, service.name);
		if (service.reportField) set(service.reportField, service.reportName);
	}
}

function forest(set, record, root) {
	bundledAssets(
		set,
		"cloudforest",
		record("cloudforest", "about/credits").assets,
	);
	const exported = record("cloudforest", "rules/book");
	const config = join(root, "src/cloudforest/config");
	const sources = openSourceFiles(root);
	const book = buildEffectiveRules(exported, {
		rulesFolder: join(config, "rules"),
		sharedConfig: JSON.parse(
			sources.readFile(join(config, "site.json"), "utf8"),
		),
		sources,
	});
	set(ruleSource("").setting, ruleFields(book));
	set("cloudforest/rules.json#", exported);
	const nameSources = [];
	for (const { name, sourceIndex } of record("cloudforest", "setup/names"))
		nameSources[sourceIndex] = name;
	set("cloudforest/names.json#names", nameSources);
	set("cloudforest/asks.json#asks", record("cloudforest", "setup/asks"));
	const cards = record("cloudforest", "deck/cards");
	set("cloudforest/deck.json#card_count", cards.length);
	const areaByCard = new Map(cards.map((card) => [card.id, card.area]));
	for (const area of record("cloudforest", "deck/areas"))
		set("cloudsoup/index.json#areas[id=" + pick(area.id) + "].name", area.name);
	for (const page of record("cloudforest", "deck/pages")) {
		set("cloudforest/deck.json#cards[id=" + pick(page.id) + "]", page);
		const service =
			"cloudsoup/areas/" +
			areaByCard.get(page.id) +
			".json#services[id=" +
			pick(page.service.id) +
			"]";
		set(service + ".name", page.service.name);
		set(service + ".short_name", page.service.short_name);
		if (page.quote)
			set(
				service + ".quotes[id=" + pick(page.quote.id) + "].text",
				page.quote.text,
			);
	}
}

function sunset(set, record) {
	const site = record("cloudsunset", "about/site");
	set(site.ref, site);
	bundledAssets(set, "cloudsunset", site.assets);
	const index = record("cloudsunset", "register/index");
	set(index.checkedField, index.checkedOn);
	set(
		"cloudsunset/register.json#schedules",
		record("cloudsunset", "register/schedules"),
	);
	for (const kind of ["entries", "renames", "versions"]) {
		for (const entry of record("cloudsunset", "register/" + kind)) {
			set(entry.ref, entry.record);
			if (entry.oldNameNowNames)
				set(entry.oldNameNowNames.field, entry.oldNameNowNames.name);
			if (entry.note?.source.field)
				set(entry.note.source.field, entry.note.text);
		}
	}
}

const products = {
	cloudsoup: soup,
	cloudballoon: balloon,
	cloudforest: forest,
	cloudsunset: sunset,
};

export function recordReader(site, root = ROOT) {
	const record = (product, file, kind) => readRecord(product, file, kind, root);
	let fields, manifest;
	return (ref) => {
		if (ref === "package.json#version") {
			manifest ??= JSON.parse(read(join(root, "package.json")));
			return follow(manifest, "version");
		}
		if (!fields) {
			fields = new Map();
			products[site]?.(
				(key, value) => {
					if (typeof key !== "string")
						throw new Error(site + ": missing reference in page record");
					if (fields.has(key) && fields.get(key) !== value)
						throw new Error(site + ": conflicting records for " + key);
					fields.set(key, value);
				},
				record,
				root,
			);
		}
		let key = ref;
		while (!fields.has(key)) {
			const end = Math.max(key.lastIndexOf("."), key.lastIndexOf("["));
			const hash = key.indexOf("#");
			if (hash < 0 || key.length === hash + 1)
				return { found: false, why: "no page record for " + ref };
			key = key.slice(0, Math.max(end, hash + 1));
		}
		return follow(fields.get(key), ref.slice(key.length));
	};
}
