// Enumerate integer neighbours of the delivered queries, retaining the CSS and query scope as evidence.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { productFiles } from "../../../../scripts/shared/testing/build-reference.mjs";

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
	const add = (query, axis, number, unit, lowerIncludes) => {
		const value = Number(number) * (unit === "px" ? 1 : FONT_PIXELS);
		const above = lowerIncludes ? Math.floor(value) + 1 : Math.ceil(value);
		if (above <= 1) throw Error("unrepresentable threshold " + query);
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
		const query = "@" + match[1] + " " + match[2].trim();
		for (const [, body] of match[2].matchAll(/\(([^()]*)\)/g)) {
			if (!/\b(width|height)\b/.test(body)) continue;
			const prefix = new RegExp(
				"^(min|max)-(width|height)\\s*:\\s*" + length + "$",
				"i",
			).exec(body.trim());
			if (prefix) {
				add(
					query,
					prefix[2],
					prefix[PREFIX_NUMBER],
					prefix[PREFIX_UNIT],
					prefix[1] === "max",
				);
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
			if (!range || !(range[LOWER_RELATION] || range[UPPER_RELATION]))
				throw Error("unsupported dimension query " + query);
			if (range[LOWER_RELATION])
				add(
					query,
					range[RANGE_AXIS],
					range[1],
					range[2],
					["<", ">="].includes(range[LOWER_RELATION]),
				);
			if (range[UPPER_RELATION])
				add(
					query,
					range[RANGE_AXIS],
					range[UPPER_NUMBER],
					range[UPPER_UNIT],
					["<=", ">"].includes(range[UPPER_RELATION]),
				);
		}
		if (
			(!query.includes("(") && !/@media (?:not )?all$/.test(query)) ||
			/\(--|\b(?:width|height)\s*:\s*(?:calc|var)\(/.test(query)
		)
			throw Error("unresolved query " + query);
		for (const feature of ["forced-colors", "prefers-reduced-motion"]) {
			if (query.includes(feature)) conditions.push({ query, feature });
		}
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
		if (!files.length) throw Error("no delivered CSS for " + site);
		return files.flatMap((file) =>
			readConditions(readFileSync(join(folder, file), "utf8")).map((row) => ({
				site,
				file,
				...row,
			})),
		);
	});
};
