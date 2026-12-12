// Keep each record finding attached to its product, file and field.
import { isDeepStrictEqual } from "node:util";
import { requireServiceIconAsset } from "../../build/service-icon.mjs";
import { readJsonFile } from "./files.mjs";

const MAX_DIAGNOSTIC_VALUE = 300;
export const isObject = (value) =>
	value !== null && typeof value === "object" && !Array.isArray(value);

function describeExpected(actual, expected) {
	if (Array.isArray(actual) && Array.isArray(expected)) {
		const first = expected.findIndex(
			(item, i) => !isDeepStrictEqual(actual[i], item),
		);
		const position =
			first < 0
				? ""
				: ", first difference at [" +
					first +
					"] expects " +
					JSON.stringify(expected[first]);
		return (
			" (expected " +
			expected.length +
			" items, found " +
			actual.length +
			position +
			")"
		);
	}
	const value = JSON.stringify(expected);
	return (
		" (expected " +
		(value?.length > MAX_DIAGNOSTIC_VALUE
			? value.slice(0, MAX_DIAGNOSTIC_VALUE) + "…"
			: value) +
		")"
	);
}

export function relations(root, products, findings) {
	const configs = new Map();
	let checks = 0;
	const record = (product, file) => products.get(product)?.records.get(file);
	const rows = (product, file) => record(product, file) ?? [];

	function judgePath(prefix) {
		function expect(condition, path, message) {
			checks++;
			if (!condition) findings.push(prefix + ": " + path + ": " + message);
		}
		function equal(actual, expected, path, meaning) {
			const matches = isDeepStrictEqual(actual, expected);
			const detail = matches ? "" : describeExpected(actual, expected);
			expect(matches, path, meaning + detail);
		}
		function index(items, key = (row) => row.id, path = "$", field = "id") {
			const indexed = new Map();
			for (const [position, item] of items.entries()) {
				const identity = key(item);
				expect(
					!indexed.has(identity),
					path + "[" + position + "]" + (field ? "." + field : ""),
					"duplicate identity " + JSON.stringify(identity),
				);
				if (!indexed.has(identity)) indexed.set(identity, item);
			}
			return indexed;
		}
		function icon(file, path) {
			if (file === null) return;
			try {
				requireServiceIconAsset(root, file, path);
				expect(true, path, "");
			} catch (error) {
				expect(false, path, error.message.slice(path.length + 2));
			}
		}
		return { expect, equal, index, icon };
	}

	const judge = (product, file) => judgePath("data/" + product + "/" + file);

	function config(product, file, checkShape) {
		const path = file.startsWith("content/")
			? "data/" + product + "/" + file
			: "src/" + product + "/" + file;
		if (!configs.has(path)) {
			const value = readJsonFile(root, path, findings);
			const valid =
				value !== undefined &&
				(!checkShape || checkShape(value, judgePath(path)));
			configs.set(path, valid ? value : undefined);
		}
		return configs.get(path);
	}

	function registeredPages(product) {
		return config(product, "pages.json", (value, { expect }) => {
			const valid = isObject(value?.pages);
			expect(valid, "$.pages", "must be an object of registered pages");
			return valid;
		})?.pages;
	}

	const schema = (product, name) => products.get(product)?.schemas.get(name);
	return {
		root,
		record,
		rows,
		schema,
		judge,
		config,
		registeredPages,
		count: () => checks,
	};
}

export function visitRecords(value, visit, path = "$") {
	if (value === null || typeof value !== "object") return;
	if (Array.isArray(value))
		value.forEach((member, i) => {
			visitRecords(member, visit, path + "[" + i + "]");
		});
	else {
		visit(value, path);
		for (const [key, member] of Object.entries(value))
			visitRecords(member, visit, path + "." + key);
	}
}
