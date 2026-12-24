// Enumerate integer neighbours of the delivered queries, retaining the CSS and query scope as evidence.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { productFiles } from "../../../../../scripts/shared/build-comparison/build-reference.mjs";

const prepareQuery = ({ match, length, add }) => {
	const query = `@${match[1]} ${match[2].trim()}`;
	for (const [, body] of match[2].matchAll(/\(([^()]*)\)/g)) {
		if (!WIDTH_HEIGHT_PATTERN.test(body)) continue;
		const prefix = new RegExp(
			`^(min|max)-(width|height)\\s*:\\s*${length}$`,
			"i",
		).exec(body.trim());
		if (prefix) {
			add({
				query,
				axis: prefix[2],
				number: prefix[PREFIX_NUMBER],
				unit: prefix[PREFIX_UNIT],
				lowerIncludes: prefix[1] === "max",
			});
			continue;
		}
		const range = new RegExp(
			"^(?:" +
				length +
				"\\s*(<=?|>=?)\\s*)?(width|height)(?:\\s*(<=?|>=?)\\s*" +
				length +
				")?$",
			"i",
		).exec(body.trim());
		if (!(range && (range[LOWER_RELATION] || range[UPPER_RELATION])))
			throw Error(`unsupported dimension query ${query}`);
		if (range[LOWER_RELATION])
			add({
				query,
				axis: range[RANGE_AXIS],
				number: range[1],
				unit: range[2],
				lowerIncludes: ["<", ">="].includes(range[LOWER_RELATION]),
			});
		if (range[UPPER_RELATION])
			add({
				query,
				axis: range[RANGE_AXIS],
				number: range[UPPER_NUMBER],
				unit: range[UPPER_UNIT],
				lowerIncludes: ["<=", ">"].includes(range[UPPER_RELATION]),
			});
	}
	return { query };
};

const checkQueryIncludesMediaNotAll = ({ query, conditions }) => {
	if (
		!(query.includes("(") || MEDIA_NOT_ALL_PATTERN.test(query)) ||
		WIDTH_HEIGHT_CALC_VAR_PATTERN.test(query)
	)
		throw Error(`unresolved query ${query}`);
	for (const feature of ["forced-colors", "prefers-reduced-motion"]) {
		if (query.includes(feature)) conditions.push({ query, feature });
	}
};

const WIDTH_HEIGHT_PATTERN = /\b(width|height)\b/;

const MEDIA_NOT_ALL_PATTERN = /@media (?:not )?all$/;

const WIDTH_HEIGHT_CALC_VAR_PATTERN =
	/\(--|\b(?:width|height)\s*:\s*(?:calc|var)\(/;

const FONT_PIXELS = 16;

const PREFIX_NUMBER = 3,
	PREFIX_UNIT = 4;

const LOWER_RELATION = 3,
	RANGE_AXIS = 4,
	UPPER_RELATION = 5,
	UPPER_NUMBER = 6,
	UPPER_UNIT = 7;

export const readConditions = (css) => {
	const conditions = [];
	const length = "(\\d*\\.?\\d+)(px|rem|em)";
	const add = ({ query, axis, number, unit, lowerIncludes }) => {
		const value = Number(number) * (unit === "px" ? 1 : FONT_PIXELS);
		const above = lowerIncludes ? Math.floor(value) + 1 : Math.ceil(value);
		if (above <= 1) throw Error(`unrepresentable threshold ${query}`);
		const scope = query.startsWith("@container") ? "container" : "viewport";
		const witness =
			scope === "container"
				? "Viewport neighbours only; actual container crossing unmeasured"
				: "Viewport media boundary";
		conditions.push({ query, scope, witness, axis, below: above - 1, above });
	};
	for (const match of css
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.matchAll(/@(media|container)\b([^{}]+)\{/gi)) {
		const { query } = prepareQuery({ match, length, add });
		checkQueryIncludesMediaNotAll({ query, conditions });
	}
	return conditions;
};

export const readMediaCensus = (root, sites, options) => {
	return sites.flatMap((site) => {
		const { dist: folder, files: members } = productFiles(root, site, {
			...options,
			historical: true,
		});
		const files = members.filter((file) => file.endsWith(".css"));
		if (!files.length) throw Error(`no delivered CSS for ${site}`);
		return files.flatMap((file) =>
			readConditions(readFileSync(join(folder, file), "utf8")).map((row) => ({
				site,
				file,
				...row,
			})),
		);
	});
};
