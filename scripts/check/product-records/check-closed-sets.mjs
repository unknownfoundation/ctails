// Require the closed-set projections whose vocabulary a converted schema or rule record retains.
import { resolveFieldPath } from "../../shared/records/record-references.mjs";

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

const resolveProjectionIdentity = ({ schema, field, alternative }) =>
	JSON.stringify([schema, field, alternative]);

const buildQuizSets = (readSchemaValue, buildClosedSet) => {
	for (const schema of ["groups", "terms"]) {
		for (const field of QUIZ_FIELDS)
			buildClosedSet(schema, "questions[]." + field, {
				values: readSchemaValue(
					"area",
					"properties.questions.items.properties." + field + ".enum",
				),
			});
	}
};

const buildRegisterSets = (readSchemaValue, buildClosedSet) => {
	buildClosedSet("register", "renames[].category", {
		values: readSchemaValue("renames", REGISTER_FIELD + "category.enum"),
	});
	for (const field of RETIREMENT_FIELDS)
		buildClosedSet("register", "retirements[]." + field, {
			values: readSchemaValue("entries", REGISTER_FIELD + field + ".enum"),
		});

	const entries = readSchemaValue("entries", REGISTER_FIELD + "scope.enum");
	const versions = readSchemaValue("versions", REGISTER_FIELD + "scope.enum");

	if (entries && versions)
		buildClosedSet("register", "retirements[].scope", {
			values: [...entries, ...versions],
		});
};

const readLocalProjections = (reader, product) => {
	const projections = new Map();
	const policy = reader.settings.products[product] ?? {};
	const readSchemaValue = (name, path) =>
		resolveFieldPath(reader.schema(product, name), path).value;
	const buildClosedSet = (schema, field, { values, alternative = null }) => {
		if (values !== undefined)
			projections.set(
				resolveProjectionIdentity({ schema, field, alternative }),
				{
					schema,
					field,
					alternative,
					values,
				},
			);
	};

	const licence =
		readSchemaValue("about", ASSET_LICENCE) ??
		readSchemaValue("about/credits", ASSET_LICENCE) ??
		readSchemaValue("site", ASSET_LICENCE) ??
		resolveFieldPath(
			reader.schema(reader.settings.licenceFallback, "site"),
			ASSET_LICENCE,
		).value;

	for (const alternative of policy.indexAlternatives ?? [null]) {
		buildClosedSet("index", "product", { values: [product], alternative });
		buildClosedSet("index", "bundled_assets[].licence", {
			values: licence,
			alternative,
		});
	}

	if (policy.quizClosedSets) buildQuizSets(readSchemaValue, buildClosedSet);

	if (policy.deckClosedSets) {
		buildClosedSet("asks", "asks[].kind", {
			values: readSchemaValue("setup/asks", "items.properties.kind.enum"),
		});
		for (const [field, key] of [
			["cards[].family", "family"],
			["dropped[].family", "family"],
			["cards[].rank", "rank"],
			["cards[].difficulty", "band"],
		]) {
			buildClosedSet("deck", field, {
				values: readSchemaValue(
					"deck/cards",
					"items.properties." + key + ".enum",
				),
			});
		}
		const bands =
			reader.record(product, reader.settings.files.rulebook)?.rank_bands ?? [];
		for (const [position, band] of bands.entries()) {
			const alternative = "rank_bands[]#" + position;
			buildClosedSet("rules", "rank_bands[].band", {
				values: [band.band],
				alternative,
			});
			buildClosedSet("rules", "rank_bands[].ranks[]", {
				values: band.ranks,
				alternative,
			});
		}
	}

	if (policy.comparisonClosedSets) {
		const kind = readSchemaValue(
			"area",
			"properties.groups.items.properties.table.properties.columns.items.properties.kind.enum",
		);
		for (const comparison of COMPARISONS)
			buildClosedSet("areas", comparison + "[].comparison.columns[].kind", {
				values: kind,
			});
	}

	if (policy.registerClosedSets)
		buildRegisterSets(readSchemaValue, buildClosedSet);

	return projections;
};

export const checkClosedSets = (reader, product) => {
	const file = reader.settings.files.closedSets;
	const sets = reader.record(product, file);

	if (!sets) return;

	const { equal, expect, index } = reader.judge(product, file);
	const present = index(sets, resolveProjectionIdentity, {
		path: "$",
		field: "",
	});
	const projections = readLocalProjections(reader, product);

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
		equal(row.product, product, {
			path: path + ".product",
			meaning: "closed set must belong to its product",
		});
		index(row.values, (value) => value, { path: path + ".values", field: "" });
		// Export-only fields, such as question-family rules, are compared by the pinned conversion.
		const expected = projections.get(resolveProjectionIdentity(row))?.values;
		if (expected) {
			equal(
				row.values,
				expected.filter((value) => value !== null),
				{
					path: path + ".values",
					meaning: "ordered values must match the declared vocabulary",
				},
			);
			equal(row.nullable, expected.includes(null), {
				path: path + ".nullable",
				meaning: "nullability must match the declared vocabulary",
			});
		}
	}
};
