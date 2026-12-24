// Keep each record finding attached to its product, file and field.
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { isDeepStrictEqual } from "node:util";
import { requireServiceIconAsset } from "../../../src/shared/build/service-icon.mjs";
import { readJsonFile } from "./read-record-files.mjs";
import { isRecord } from "../../../src/shared/build/is-record.mjs";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";

const readConfigModule = (sources, file, { findings, isPageRegistry }) => {
	try {
		return isPageRegistry
			? readPageRegistry(file, sources.readFile)
			: readSourceRecord(sources.readFile(file, "utf8"));
	} catch (error) {
		findings.push(file + ": " + error.message);
	}
};

const formatExpected = (actual, expected, maxDiagnosticValue) => {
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
		// biome-ignore lint/suspicious/noUnnecessaryConditions: An absent expected field has no JSON string.
		(value?.length > maxDiagnosticValue
			? value.slice(0, maxDiagnosticValue) + "…"
			: value) +
		")"
	);
};

export const checkRelations = (
	root,
	products,
	{
		findings,
		settings,
		sources = buildSourceFileReader(root),
		readIconAsset = requireServiceIconAsset,
	},
) => {
	const { maxDiagnosticValue } = settings;
	const configs = new Map();
	let checks = 0;
	const writeRecord = (product, file) =>
		products.get(product)?.records.get(file);
	const readRows = (product, file) => writeRecord(product, file) ?? [];

	const checkPath = (prefix) => {
		const checkExpectation = (condition, path, message) => {
			checks++;
			if (!condition) findings.push(prefix + ": " + path + ": " + message);
		};
		const checkEqual = (actual, expected, { path, meaning }) => {
			const matches = isDeepStrictEqual(actual, expected);
			const detail = matches
				? ""
				: formatExpected(actual, expected, maxDiagnosticValue);

			checkExpectation(matches, path, meaning + detail);
		};
		const readIndex = (
			items,
			key = (row) => row.id,
			{ path = "$", field = "id" } = {},
		) => {
			const rowsById = new Map();

			for (const [position, item] of items.entries()) {
				const identity = key(item);
				checkExpectation(
					!rowsById.has(identity),
					path + "[" + position + "]" + (field ? "." + field : ""),
					"duplicate identity " + JSON.stringify(identity),
				);
				if (!rowsById.has(identity)) rowsById.set(identity, item);
			}

			return rowsById;
		};
		const checkIcon = (file, path) => {
			if (file === null) return;
			try {
				readIconAsset(root, { file, id: path }, settings.awsIconFolder);
				checkExpectation(true, path, "");
			} catch (error) {
				checkExpectation(false, path, error.message.slice(path.length + 2));
			}
		};

		return {
			expect: checkExpectation,
			equal: checkEqual,
			index: readIndex,
			icon: checkIcon,
		};
	};

	const checkProductFile = (product, file) =>
		checkPath(settings.dataPrefix + product + "/" + file);

	const checkConfig = (product, file, checkShape) => {
		const path = file.startsWith(settings.contentPrefix)
			? settings.dataPrefix + product + "/" + file
			: settings.sourcePrefix + product + "/" + file;

		if (!configs.has(path)) {
			const source = resolveSourceRecordPath(path, sources.exists);
			const value = source.endsWith(".mjs")
				? readConfigModule(sources, source, {
						findings,
						isPageRegistry: file === settings.pageRegistry,
					})
				: readJsonFile(sources, source, findings);
			const valid =
				value !== undefined &&
				(!checkShape || checkShape(value, checkPath(source)));
			configs.set(path, valid ? value : undefined);
		}

		return configs.get(path);
	};

	const readRegisteredPages = (product) => {
		return checkConfig(product, settings.pageRegistry, (value, { expect }) => {
			const valid = isRecord(value?.pages);

			expect(valid, "$.pages", "must be an object of registered pages");

			return valid;
		})?.pages;
	};

	const readSchema = (product, name) =>
		products.get(product)?.schemas.get(name);

	return {
		settings,
		readFile: sources.readFile,
		hasRegularFile: sources.isRegularFile,
		record: writeRecord,
		rows: readRows,
		schema: readSchema,
		judge: checkProductFile,
		config: checkConfig,
		registeredPages: readRegisteredPages,
		count: () => checks,
	};
};

export const readRecordBranches = (value, visit, path = "$") => {
	if (value === null || typeof value !== "object") return;
	if (Array.isArray(value))
		value.forEach((member, i) => {
			readRecordBranches(member, visit, path + "[" + i + "]");
		});
	else {
		visit(value, path);
		for (const [key, member] of Object.entries(value))
			readRecordBranches(member, visit, path + "." + key);
	}
};
