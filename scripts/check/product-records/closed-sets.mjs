// Require the closed-set projections whose vocabulary a converted schema or rule record retains.
import { follow } from "../refs.mjs";

const QUIZ_FIELDS = ["band", "choice_kind", "difficulty", "family"];
const RETIREMENT_FIELDS = [
	"category",
	"icon_absence_reason",
	"key_day_kind",
	"page_role",
	"replacement_status",
	"stands_on",
	"status",
];
const COMPARISONS = [
	"groups",
	"services[].parts.component_groups",
	"services[].parts.type_groups",
];
const ASSET_LICENCE = "properties.assets.items.properties.licence.enum";
const REGISTER_FIELD = "items.properties.record.properties.";

const identity = ({ schema, field, alternative }) =>
	JSON.stringify([schema, field, alternative]);

function localProjections(reader, product) {
	const projections = new Map();
	const at = (name, path) => follow(reader.schema(product, name), path).value;
	function add(schema, field, values, alternative = null) {
		if (values !== undefined)
			projections.set(identity({ schema, field, alternative }), {
				schema,
				field,
				alternative,
				values,
			});
	}

	const licence =
		at("about", ASSET_LICENCE) ??
		at("about/credits", ASSET_LICENCE) ??
		at("site", ASSET_LICENCE) ??
		follow(reader.schema("cloudsunset", "site"), ASSET_LICENCE).value;
	for (const alternative of product === "cloudballoon"
		? ["#0", "#1"]
		: [null]) {
		add("index", "product", [product], alternative);
		add("index", "bundled_assets[].licence", licence, alternative);
	}

	if (product === "cloudballoon") {
		for (const schema of ["groups", "terms"]) {
			for (const field of QUIZ_FIELDS)
				add(
					schema,
					"questions[]." + field,
					at(
						"area",
						"properties.questions.items.properties." + field + ".enum",
					),
				);
		}
	}

	if (product === "cloudforest") {
		add("asks", "asks[].kind", at("setup/asks", "items.properties.kind.enum"));
		for (const [field, key] of [
			["cards[].family", "family"],
			["dropped[].family", "family"],
			["cards[].rank", "rank"],
			["cards[].difficulty", "band"],
		]) {
			add("deck", field, at("deck/cards", "items.properties." + key + ".enum"));
		}
		const bands = reader.record(product, "rules/book.json")?.rank_bands ?? [];
		for (const [position, band] of bands.entries()) {
			const alternative = "rank_bands[]#" + position;
			add("rules", "rank_bands[].band", [band.band], alternative);
			add("rules", "rank_bands[].ranks[]", band.ranks, alternative);
		}
	}

	if (product === "cloudsoup") {
		const kind = at(
			"area",
			"properties.groups.items.properties.table.properties.columns.items.properties.kind.enum",
		);
		for (const comparison of COMPARISONS)
			add("areas", comparison + "[].comparison.columns[].kind", kind);
	}

	if (product === "cloudsunset") {
		add(
			"register",
			"renames[].category",
			at("renames", REGISTER_FIELD + "category.enum"),
		);
		for (const field of RETIREMENT_FIELDS)
			add(
				"register",
				"retirements[]." + field,
				at("entries", REGISTER_FIELD + field + ".enum"),
			);
		const entries = at("entries", REGISTER_FIELD + "scope.enum");
		const versions = at("versions", REGISTER_FIELD + "scope.enum");
		if (entries && versions)
			add("register", "retirements[].scope", [...entries, ...versions]);
	}
	return projections;
}

export function checkClosedSets(reader, product) {
	const file = "closed-sets.json";
	const sets = reader.record(product, file);
	if (!sets) return;
	const { equal, expect, index } = reader.judge(product, file);
	const present = index(sets, identity, "$", "");
	const projections = localProjections(reader, product);
	for (const [key, { schema, field, alternative }] of projections) {
		const name =
			schema +
			"/" +
			field +
			(alternative === null ? "" : " (" + alternative + ")");
		expect(present.has(key), "$", "missing closed set projection " + name);
	}
	for (const [i, row] of sets.entries()) {
		const path = "$[" + i + "]";
		equal(
			row.product,
			product,
			path + ".product",
			"closed set must belong to its product",
		);
		index(row.values, (value) => value, path + ".values", "");
		// Export-only fields, such as question-family rules, are compared by the pinned conversion.
		const expected = projections.get(identity(row))?.values;
		if (expected) {
			equal(
				row.values,
				expected.filter((value) => value !== null),
				path + ".values",
				"ordered values must match the declared vocabulary",
			);
			equal(
				row.nullable,
				expected.includes(null),
				path + ".nullable",
				"nullability must match the declared vocabulary",
			);
		}
	}
}
